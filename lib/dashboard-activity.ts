import type { createSupabaseServer } from "@/lib/supabase-server";

type SupabaseServer = Awaited<ReturnType<typeof createSupabaseServer>>;

export type DashboardActivity = {
  id: string;
  title: string;
  occurredAt: string;
  tone: "info" | "success";
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readString(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function readCount(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) ? Math.max(0, value) : 0;
}

function hasValidDate(value: string | null): value is string {
  return value !== null && Number.isFinite(Date.parse(value));
}

export async function getDashboardActivity(
  supabase: SupabaseServer,
  userId: string,
): Promise<DashboardActivity[] | null> {
  const [runsResult, researchPages] = await Promise.all([
    supabase
      .from("agent_runs")
      .select("id, job_title_searched, jobs_found, completed_at, started_at")
      .eq("user_id", userId)
      .eq("status", "completed")
      .order("completed_at", { ascending: false })
      .limit(10),
    (async () => {
      const rows: unknown[] = [];
      for (let offset = 0; ; offset += 1000) {
        const page = await supabase
          .from("jobs")
          .select("id, company, found_at, researched_at:company_research->_metadata->>researchedAt")
          .eq("user_id", userId)
          .not("company_research", "is", null)
          .range(offset, offset + 999);
        if (page.error) return { data: null, error: page.error };
        rows.push(...(page.data ?? []));
        if ((page.data?.length ?? 0) < 1000) return { data: rows, error: null };
      }
    })(),
  ]);

  if (runsResult.error) console.error("[dashboard/activity] Could not load completed searches", runsResult.error);
  if (researchPages.error) console.error("[dashboard/activity] Could not load company research", researchPages.error);
  if (runsResult.error && researchPages.error) return null;

  const activities: DashboardActivity[] = [];
  for (const rawRun of runsResult.data ?? []) {
    if (!isRecord(rawRun)) continue;
    const id = readString(rawRun.id);
    const title = readString(rawRun.job_title_searched);
    const occurredAt = readString(rawRun.completed_at) ?? readString(rawRun.started_at);
    if (!id || !title || !hasValidDate(occurredAt)) continue;
    activities.push({
      id: `search-${id}`,
      title: `Found ${readCount(rawRun.jobs_found)} jobs for ${title}`,
      occurredAt,
      tone: "success",
    });
  }

  for (const rawResearch of researchPages.data ?? []) {
    if (!isRecord(rawResearch)) continue;
    const id = readString(rawResearch.id);
    const company = readString(rawResearch.company);
    const researchedAt = readString(rawResearch.researched_at) ?? readString(rawResearch.found_at);
    if (!id || !company || !hasValidDate(researchedAt)) continue;
    activities.push({
      id: `research-${id}`,
      title: `Researched ${company}`,
      occurredAt: researchedAt,
      tone: "info",
    });
  }

  return activities
    .sort((first, second) => Date.parse(second.occurredAt) - Date.parse(first.occurredAt))
    .slice(0, 5);
}
