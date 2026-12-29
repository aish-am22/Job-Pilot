import { notFound } from "next/navigation";
import { AuthenticatedNav } from "@/components/layout/AuthenticatedNav";
import { JobDetails } from "@/components/job-details/JobDetails";
import { createSupabaseServer, requireSupabaseUser } from "@/lib/supabase-server";
import type { CompanyResearchDossier, JobDetailsRow } from "@/types/jobs";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function toText(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function toTextList(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string" && Boolean(item.trim())).map((item) => item.trim())
    : [];
}

function parseCompanyResearch(value: unknown): CompanyResearchDossier | null {
  if (!isRecord(value)) return null;
  const companyOverview = toText(value.companyOverview);
  const whyThisRole = toText(value.whyThisRole);
  if (!companyOverview || !whyThisRole) return null;
  return {
    companyOverview,
    whyThisRole,
    techStack: toTextList(value.techStack),
    culture: toTextList(value.culture),
    yourEdge: toTextList(value.yourEdge),
    gapsToAddress: toTextList(value.gapsToAddress),
    smartQuestions: toTextList(value.smartQuestions),
    interviewPrep: toTextList(value.interviewPrep),
    sources: toTextList(value.sources),
  };
}

function parseJob(value: unknown): JobDetailsRow | null {
  if (!isRecord(value) || typeof value.id !== "string" || typeof value.title !== "string" || typeof value.company !== "string") {
    return null;
  }
  return {
    id: value.id,
    title: value.title,
    company: value.company,
    location: toText(value.location),
    salary: toText(value.salary),
    job_type: toText(value.job_type),
    about_role: toText(value.about_role),
    responsibilities: toTextList(value.responsibilities),
    requirements: toTextList(value.requirements),
    nice_to_have: toTextList(value.nice_to_have),
    benefits: toTextList(value.benefits),
    about_company: toText(value.about_company),
    match_score: typeof value.match_score === "number" ? value.match_score : null,
    match_reason: toText(value.match_reason),
    matched_skills: toTextList(value.matched_skills),
    missing_skills: toTextList(value.missing_skills),
    company_research: parseCompanyResearch(value.company_research),
    external_apply_url: toText(value.external_apply_url),
    found_at: typeof value.found_at === "string" ? value.found_at : null,
  };
}

export default async function JobDetailsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireSupabaseUser();
  const supabase = await createSupabaseServer();
  const { data, error } = await supabase
    .from("jobs")
    .select("id, title, company, location, salary, job_type, about_role, responsibilities, requirements, nice_to_have, benefits, about_company, match_score, match_reason, matched_skills, missing_skills, company_research, external_apply_url, found_at")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (error) {
    console.error("[job-details/page] Could not load saved job", error);
    notFound();
  }
  const job = parseJob(data);
  if (!job) notFound();

  return (
    <main className="authenticated-page find-jobs-page job-details-page">
      <AuthenticatedNav />
      <JobDetails job={job} />
    </main>
  );
}
