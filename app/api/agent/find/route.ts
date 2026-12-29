import { PostHog } from "posthog-node";
import { discoverAndSaveJobs } from "@/agent/adzuna";
import { detectAdzunaCountry } from "@/lib/adzuna";
import { createSupabaseServer } from "@/lib/supabase-server";
import { MATCH_THRESHOLD } from "@/lib/utils";

export const runtime = "nodejs";

type EventPayload = {
  event: string;
  properties: Record<string, string | number>;
};

type SupabaseServer = Awaited<ReturnType<typeof createSupabaseServer>>;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readString(value: unknown): string | null {
  return typeof value === "string" ? value.trim() : null;
}

async function captureSearchEvents(userId: string, events: EventPayload[]): Promise<void> {
  const projectToken = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN;
  const host = process.env.NEXT_PUBLIC_POSTHOG_HOST;
  if (!projectToken || !host || events.length === 0) return;

  const posthog = new PostHog(projectToken, {
    host,
    flushAt: 1,
    flushInterval: 0,
  });
  try {
    for (const event of events) {
      posthog.capture({
        distinctId: userId,
        event: event.event,
        properties: { userId, ...event.properties },
      });
    }
  } catch (error) {
    console.error("[agent/find] Could not capture PostHog events", error);
  } finally {
    try {
      await posthog.shutdown();
    } catch (error) {
      console.error("[agent/find] Could not flush PostHog events", error);
    }
  }
}

async function updateRunStatus(
  supabase: SupabaseServer,
  runId: string,
  userId: string,
  status: "completed" | "failed",
  jobsFound: number,
): Promise<boolean> {
  try {
    const { error } = await supabase
      .from("agent_runs")
      .update({ status, jobs_found: jobsFound, completed_at: new Date().toISOString() })
      .eq("id", runId)
      .eq("user_id", userId);
    if (error) console.error("[agent/find] Could not update agent run status", error);
    return !error;
  } catch (error) {
    console.error("[agent/find] Could not update agent run status", error);
    return false;
  }
}

export async function POST(request: Request): Promise<Response> {
  let activeRun: { supabase: SupabaseServer; runId: string; userId: string } | null = null;
  try {
    const supabase = await createSupabaseServer();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return Response.json({ success: false, error: "Please sign in to find jobs." }, { status: 401 });
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return Response.json({ success: false, error: "Enter a job title and location, then try again." }, { status: 400 });
    }
    if (!isRecord(body)) {
      return Response.json({ success: false, error: "Enter a job title and location, then try again." }, { status: 400 });
    }

    const jobTitle = readString(body.jobTitle);
    const location = readString(body.location) ?? "";
    if (
      !jobTitle || jobTitle.length > 100 || location.length > 120 ||
      (body.location !== undefined && typeof body.location !== "string")
    ) {
      return Response.json({ success: false, error: "Enter a job title under 100 characters and a location under 120 characters." }, { status: 400 });
    }

    const { data: run, error: runError } = await supabase
      .from("agent_runs")
      .insert({
        user_id: user.id,
        status: "running",
        job_title_searched: jobTitle,
        location_searched: location,
      })
      .select("id")
      .single();

    if (runError || !run) {
      console.error("[agent/find] Could not create agent run", runError);
      return Response.json({ success: false, error: "Search could not start. Please try again." }, { status: 500 });
    }
    activeRun = { supabase, runId: run.id, userId: user.id };

    await captureSearchEvents(user.id, [{
      event: "job_search_started",
      properties: { jobTitle, location },
    }]);

    const country = detectAdzunaCountry(location);
    let result;
    try {
      result = await discoverAndSaveJobs({
        supabase,
        userId: user.id,
        runId: run.id,
        jobTitle,
        location,
        country,
      });
    } catch (error) {
      console.error("[agent/find] Discovery failed unexpectedly", error instanceof Error ? error.message : "Unknown error");
      try {
        await supabase.from("agent_logs").insert({
          run_id: run.id,
          user_id: user.id,
          level: "error",
          message: "Job discovery failed unexpectedly.",
        });
      } catch (logError) {
        console.error("[agent/find] Could not write agent log", logError);
      }
      await updateRunStatus(supabase, run.id, user.id, "failed", 0);
      return Response.json({ success: false, error: "Job search failed. Please try again." }, { status: 500 });
    }

    if (!result.success) {
      await updateRunStatus(supabase, run.id, user.id, "failed", 0);
      return Response.json({ success: false, error: result.message }, { status: result.reason === "database" ? 500 : 502 });
    }

    if (!await updateRunStatus(supabase, run.id, user.id, "completed", result.jobs.length)) {
      return Response.json({ success: false, error: "Jobs were found, but the search status could not be saved. Refresh to check your results." }, { status: 500 });
    }
    activeRun = null;

    const strongMatches = result.jobs.filter((job) => (job.match_score ?? 0) >= MATCH_THRESHOLD).length;
    await captureSearchEvents(user.id, result.jobs.map((job) => ({
      event: "job_found",
      properties: { source: "search", matchScore: job.match_score ?? 0 },
    })));

    const message = result.jobs.length === 0
      ? "No jobs found. Try a different title or location."
      : `Found ${result.jobs.length} jobs and saved ${strongMatches} strong matches.`;

    return Response.json({
      success: true,
      data: { jobs: result.jobs, message, runId: run.id },
    });
  } catch (error) {
    console.error("[agent/find] Job search failed", error instanceof Error ? error.message : "Unknown error");
    if (activeRun) {
      await updateRunStatus(activeRun.supabase, activeRun.runId, activeRun.userId, "failed", 0);
    }
    return Response.json({ success: false, error: "Job search failed. Please try again." }, { status: 500 });
  }
}
