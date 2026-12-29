import type { SupabaseClient } from "@supabase/supabase-js";

export type DashboardTrend = {
  label: string;
  tone: "positive" | "negative" | "neutral";
};

export type DashboardStats = {
  totalJobs: number;
  averageMatchRate: number | null;
  companiesResearched: number;
  jobsThisWeek: number;
  jobsTrend: DashboardTrend;
  matchRateTrend: DashboardTrend | null;
};

type MatchScoreRecord = {
  match_score: number | null;
  found_at: string;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseMatchScoreRecord(value: unknown): MatchScoreRecord | null {
  if (!isRecord(value) || typeof value.found_at !== "string") return null;
  if (value.match_score !== null && (typeof value.match_score !== "number" || !Number.isFinite(value.match_score))) return null;
  return { match_score: value.match_score, found_at: value.found_at };
}

function formatTrend(current: number, previous: number): DashboardTrend {
  if (previous === 0) {
    return current === 0
      ? { label: "0%", tone: "neutral" }
      : { label: "New", tone: "positive" };
  }

  const difference = Math.round(((current - previous) / Math.abs(previous)) * 100);
  return {
    label: `${difference > 0 ? "+" : ""}${difference}%`,
    tone: difference > 0 ? "positive" : difference < 0 ? "negative" : "neutral",
  };
}

export async function getDashboardStats(
  supabase: SupabaseClient,
  userId: string,
  now = new Date(),
): Promise<DashboardStats | null> {
  const weekStart = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const previousWeekStart = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000);
  const weekStartIso = weekStart.toISOString();
  const previousWeekStartIso = previousWeekStart.toISOString();

  try {
    const [totalJobsResult, companiesResult, jobsThisWeekResult, jobsPreviousWeekResult] = await Promise.all([
      supabase.from("jobs").select("id", { count: "exact", head: true }).eq("user_id", userId),
      supabase.from("jobs").select("id", { count: "exact", head: true }).eq("user_id", userId).not("company_research", "is", null),
      supabase.from("jobs").select("id", { count: "exact", head: true }).eq("user_id", userId).gte("found_at", weekStartIso),
      supabase.from("jobs").select("id", { count: "exact", head: true }).eq("user_id", userId).gte("found_at", previousWeekStartIso).lt("found_at", weekStartIso),
    ]);

    const countResults = [totalJobsResult, companiesResult, jobsThisWeekResult, jobsPreviousWeekResult];
    if (countResults.some((result) => result.error)) {
      throw countResults.find((result) => result.error)?.error ?? new Error("Dashboard counts could not be loaded.");
    }

    let offset = 0;
    const pageSize = 1000;
    let totalScore = 0;
    let scoredJobs = 0;
    let currentWeekScore = 0;
    let currentWeekScoredJobs = 0;
    let previousWeekScore = 0;
    let previousWeekScoredJobs = 0;

    while (true) {
      const { data, error } = await supabase
        .from("jobs")
        .select("match_score, found_at")
        .eq("user_id", userId)
        .order("found_at", { ascending: true })
        .order("id", { ascending: true })
        .range(offset, offset + pageSize - 1);

      if (error) throw error;
      const rows: unknown = data;
      if (!Array.isArray(rows)) throw new Error("Dashboard match scores had an invalid response.");

      for (const value of rows) {
        const row = parseMatchScoreRecord(value);
        if (!row || row.match_score === null) continue;
        const foundAt = new Date(row.found_at).getTime();
        if (!Number.isFinite(foundAt)) continue;

        totalScore += row.match_score;
        scoredJobs += 1;
        if (foundAt >= weekStart.getTime()) {
          currentWeekScore += row.match_score;
          currentWeekScoredJobs += 1;
        } else if (foundAt >= previousWeekStart.getTime()) {
          previousWeekScore += row.match_score;
          previousWeekScoredJobs += 1;
        }
      }

      if (rows.length < pageSize) break;
      offset += pageSize;
    }

    const currentAverage = currentWeekScoredJobs > 0 ? currentWeekScore / currentWeekScoredJobs : null;
    const previousAverage = previousWeekScoredJobs > 0 ? previousWeekScore / previousWeekScoredJobs : null;
    const matchRateTrend = currentAverage === null || previousAverage === null
      ? null
      : formatTrend(currentAverage, previousAverage);

    return {
      totalJobs: totalJobsResult.count ?? 0,
      averageMatchRate: scoredJobs > 0 ? Math.round(totalScore / scoredJobs) : null,
      companiesResearched: companiesResult.count ?? 0,
      jobsThisWeek: jobsThisWeekResult.count ?? 0,
      jobsTrend: formatTrend(jobsThisWeekResult.count ?? 0, jobsPreviousWeekResult.count ?? 0),
      matchRateTrend,
    };
  } catch (error) {
    console.error("[dashboard-stats] Could not load user job metrics", error);
    return null;
  }
}
