import { FindJobsWorkspace } from "@/components/find-jobs/FindJobsWorkspace";
import { AuthenticatedNav } from "@/components/layout/AuthenticatedNav";
import { MATCH_THRESHOLD } from "@/lib/utils";
import { createSupabaseServer, requireSupabaseUser } from "@/lib/supabase-server";
import type { JobSearchRow } from "@/types/jobs";

const jobsPerPage = 20;

type MatchFilter = "all" | "high" | "low";
type SortOrder = "score" | "newest" | "oldest";
type PageSearchParams = Promise<Record<string, string | string[] | undefined>>;
type FindJobsPageProps = { searchParams: PageSearchParams };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseJobRows(value: unknown): JobSearchRow[] {
  if (!Array.isArray(value)) return [];
  const jobs: JobSearchRow[] = [];
  for (const item of value) {
    if (
      !isRecord(item) || typeof item.id !== "string" || typeof item.company !== "string" ||
      typeof item.title !== "string" || typeof item.found_at !== "string" ||
      (typeof item.match_score !== "number" && item.match_score !== null) ||
      (typeof item.salary !== "string" && item.salary !== null)
    ) {
      continue;
    }
    jobs.push({
      id: item.id,
      company: item.company,
      title: item.title,
      match_score: item.match_score,
      salary: item.salary,
      found_at: item.found_at,
    });
  }
  return jobs;
}

function firstParam(value: string | string[] | undefined): string {
  return Array.isArray(value) ? value[0] ?? "" : value ?? "";
}

function normalizeSearch(value: string): string {
  return value
    .replace(/[^\p{L}\p{N}\s-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 100);
}

function parsePage(value: string): number {
  const page = Number.parseInt(value, 10);
  return Number.isSafeInteger(page) && page > 0 ? page : 1;
}

export default async function FindJobsPage({ searchParams }: FindJobsPageProps) {
  const params = await searchParams;
  const user = await requireSupabaseUser();
  const supabase = await createSupabaseServer();
  const searchQuery = normalizeSearch(firstParam(params.q));
  const rawMatchFilter = firstParam(params.match);
  const matchFilter: MatchFilter = rawMatchFilter === "high" || rawMatchFilter === "low" ? rawMatchFilter : "all";
  const rawSortOrder = firstParam(params.sort);
  const sortOrder: SortOrder = rawSortOrder === "newest" || rawSortOrder === "oldest" ? rawSortOrder : "score";
  const requestedPage = parsePage(firstParam(params.page));
  const { data: latestRun, error: runError } = await supabase
    .from("agent_runs")
    .select("id, jobs_found")
    .eq("user_id", user.id)
    .eq("status", "completed")
    .order("started_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  const latestRunId = latestRun && typeof latestRun.id === "string" ? latestRun.id : null;

  let countQuery = supabase
    .from("jobs")
    .select("id", { count: "exact", head: true })
    .eq("user_id", user.id);
  if (latestRunId) countQuery = countQuery.eq("run_id", latestRunId);
  if (matchFilter === "high") countQuery = countQuery.gte("match_score", MATCH_THRESHOLD);
  if (matchFilter === "low") countQuery = countQuery.lt("match_score", MATCH_THRESHOLD);
  if (searchQuery) {
    const pattern = `%${searchQuery}%`;
    countQuery = countQuery.or(`company.ilike.${pattern},title.ilike.${pattern}`);
  }
  const { count, error: countError } = await countQuery;

  const totalCount = countError ? 0 : count ?? 0;
  const pageCount = Math.ceil(totalCount / jobsPerPage);
  const currentPage = pageCount === 0 ? 1 : Math.min(requestedPage, pageCount);
  let initialJobs: JobSearchRow[] = [];
  let initialMessage: string | null = null;
  let initialError: string | null = null;

  if (countError) {
    console.error("[find-jobs/page] Could not count saved matches", countError);
    initialError = "Saved matches could not be loaded. Refresh to try again.";
  } else {
    let jobsQuery = supabase
      .from("jobs")
      .select("id, company, title, match_score, salary, found_at")
      .eq("user_id", user.id);
    if (latestRunId) jobsQuery = jobsQuery.eq("run_id", latestRunId);
    if (matchFilter === "high") jobsQuery = jobsQuery.gte("match_score", MATCH_THRESHOLD);
    if (matchFilter === "low") jobsQuery = jobsQuery.lt("match_score", MATCH_THRESHOLD);
    if (searchQuery) {
      const pattern = `%${searchQuery}%`;
      jobsQuery = jobsQuery.or(`company.ilike.${pattern},title.ilike.${pattern}`);
    }
    if (sortOrder === "score") {
      jobsQuery = jobsQuery
        .order("match_score", { ascending: false, nullsFirst: false })
        .order("found_at", { ascending: false });
    } else {
      jobsQuery = jobsQuery
        .order("found_at", { ascending: sortOrder === "newest" })
        .order("match_score", { ascending: false, nullsFirst: false });
    }
    const firstIndex = (currentPage - 1) * jobsPerPage;
    const { data: jobData, error: jobsError } = await jobsQuery.range(firstIndex, firstIndex + jobsPerPage - 1);
    if (jobsError) {
      console.error("[find-jobs/page] Could not load saved matches", jobsError);
      initialError = "Saved matches could not be loaded. Refresh to try again.";
    } else {
      initialJobs = parseJobRows(jobData);
    }
  }

  if (runError) {
    console.error("[find-jobs/page] Could not load the latest search summary", runError);
  } else if (latestRunId) {
    const { data: latestRunJobs, error: latestRunJobsError } = await supabase
      .from("jobs")
      .select("match_score")
      .eq("user_id", user.id)
      .eq("run_id", latestRunId);
    if (latestRunJobsError) {
      console.error("[find-jobs/page] Could not load latest search summary counts", latestRunJobsError);
    } else {
      const runJobCount = Array.isArray(latestRunJobs) ? latestRunJobs.length : 0;
      const strongMatches = Array.isArray(latestRunJobs)
        ? latestRunJobs.filter((job) => isRecord(job) && typeof job.match_score === "number" && job.match_score >= MATCH_THRESHOLD).length
        : 0;
      initialMessage = runJobCount === 0
        ? "No jobs found. Try a different title or location."
        : `Found ${runJobCount} jobs and saved ${strongMatches} strong matches.`;
    }
  }

  return (
    <main className="authenticated-page find-jobs-page">
      <AuthenticatedNav showSignOut={false} />
      <FindJobsWorkspace
        initialJobs={initialJobs}
        initialMessage={initialMessage}
        initialError={initialError}
        matchFilter={matchFilter}
        sortOrder={sortOrder}
        searchQuery={searchQuery}
        currentPage={currentPage}
        pageCount={pageCount}
        totalCount={totalCount}
      />
    </main>
  );
}
