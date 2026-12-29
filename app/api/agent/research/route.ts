import { PostHog } from "posthog-node";
import { researchCompany } from "@/agent/research";
import { createSupabaseServer } from "@/lib/supabase-server";
import type { CompanyResearchDossier } from "@/types/jobs";

export const runtime = "nodejs";
export const maxDuration = 120;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readString(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function readStringArray(value: unknown, maxItems = 40, maxLength = 160): string[] {
  return Array.isArray(value)
    ? value
      .filter((entry): entry is string => typeof entry === "string")
      .slice(0, maxItems)
      .map((entry) => entry.trim().slice(0, maxLength))
      .filter(Boolean)
    : [];
}

function readWorkExperience(value: unknown): Array<Record<string, string | boolean>> {
  if (!Array.isArray(value)) return [];
  return value
    .filter(isRecord)
    .slice(0, 3)
    .map((role) => ({
      company: readString(role.company).slice(0, 160),
      title: readString(role.title).slice(0, 160),
      start_date: readString(role.start_date).slice(0, 40),
      end_date: readString(role.end_date).slice(0, 40),
      currently_working: role.currently_working === true,
      responsibilities: readString(role.responsibilities).slice(0, 1400),
    }));
}

function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

function apiError(message: string, status: number): Response {
  return Response.json({ success: false, error: message }, { status });
}

async function captureResearchEvent(userId: string, jobId: string, company: string): Promise<void> {
  const projectToken = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN;
  const host = process.env.NEXT_PUBLIC_POSTHOG_HOST;
  if (!projectToken || !host) return;

  const posthog = new PostHog(projectToken, { host, flushAt: 1, flushInterval: 0 });
  try {
    posthog.capture({
      distinctId: userId,
      event: "company_researched",
      properties: { userId, jobId, company },
    });
  } catch (error) {
    console.error("[agent/research] Could not capture PostHog event", error);
  } finally {
    try {
      await posthog.shutdown();
    } catch (error) {
      console.error("[agent/research] Could not flush PostHog event", error);
    }
  }
}

function logGeminiFailure(error: unknown): number {
  const status = isRecord(error) && typeof error.status === "number" ? error.status : null;
  console.error("[agent/research] Gemini synthesis failed", { status });
  return status === 429 ? 429 : status === 503 ? 503 : 502;
}

export async function POST(request: Request): Promise<Response> {
  try {
    const supabase = await createSupabaseServer();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) return apiError("Please sign in again before researching this company.", 401);

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return apiError("Choose a saved job and try again.", 400);
    }
    const jobId = isRecord(body) ? readString(body.jobId) : "";
    if (!isUuid(jobId)) return apiError("Choose a valid saved job and try again.", 400);

    const { data: job, error: jobError } = await supabase
      .from("jobs")
      .select("id, title, company, source_url, external_apply_url, about_role, responsibilities, requirements, matched_skills, missing_skills")
      .eq("id", jobId)
      .eq("user_id", user.id)
      .maybeSingle();
    if (jobError) {
      console.error("[agent/research] Could not load saved job", jobError);
      return apiError("This job could not be loaded. Please try again.", 500);
    }
    if (!job) return apiError("This saved job could not be found.", 404);

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("current_title, years_experience, experience_level, skills, work_experience")
      .eq("id", user.id)
      .maybeSingle();
    if (profileError) {
      console.error("[agent/research] Could not load candidate profile", profileError);
      return apiError("Your profile could not be loaded. Please try again.", 500);
    }

    let dossier: CompanyResearchDossier;
    try {
      dossier = await researchCompany({
        sourceUrl: readString(job.source_url) || readString(job.external_apply_url) || null,
        title: readString(job.title).slice(0, 200),
        company: readString(job.company).slice(0, 200),
        description: [
          readString(job.about_role),
          ...readStringArray(job.responsibilities, 12, 1200),
          ...readStringArray(job.requirements, 12, 1200),
        ].filter(Boolean).join("\n").slice(0, 12000),
        matchedSkills: readStringArray(job.matched_skills, 30, 120),
        missingSkills: readStringArray(job.missing_skills, 30, 120),
      }, {
        currentTitle: readString(profile?.current_title).slice(0, 160),
        yearsExperience: typeof profile?.years_experience === "number" ? profile.years_experience : null,
        experienceLevel: readString(profile?.experience_level) || null,
        skills: readStringArray(profile?.skills, 40, 100),
        workExperience: readWorkExperience(profile?.work_experience),
      });
    } catch (error) {
      if (error instanceof Error && error.message === "Gemini is not configured.") {
        console.error("[agent/research] GEMINI_API_KEY is not configured");
        return apiError("Company research is not available right now.", 503);
      }
      const status = logGeminiFailure(error);
      return apiError(
        status === 429
          ? "Gemini is at its current free-tier limit. Please wait and try again."
          : status === 503
            ? "Gemini is temporarily overloaded. Please try again in a moment."
          : "Gemini could not complete company research right now. Please try again.",
        status,
      );
    }

    const researchTimestamp = new Date().toISOString();
    const savedDossier = {
      ...dossier,
      _metadata: { researchedAt: researchTimestamp },
    };
    const { data: updatedJob, error: updateError } = await supabase
      .from("jobs")
      .update({ company_research: savedDossier })
      .eq("id", jobId)
      .eq("user_id", user.id)
      .select("id")
      .maybeSingle();
    if (updateError || !updatedJob) {
      console.error("[agent/research] Could not save company dossier", updateError);
      return apiError("Research completed, but could not be saved. Your previous dossier is still available.", 500);
    }

    await captureResearchEvent(user.id, jobId, job.company);
    return Response.json({ success: true, data: { dossier } });
  } catch (error) {
    console.error("[agent/research] Research request failed", error instanceof Error ? error.message : "Unknown error");
    return apiError("Company research failed. Please try again.", 500);
  }
}
