const POSTHOG_PROJECT_ID = 839879;
const DASHBOARD_TIME_ZONE = "Asia/Kolkata";

export type DashboardChartState<T> =
  | { status: "data"; data: T[] }
  | { status: "empty"; data: [] }
  | { status: "unavailable"; data: [] };

export type DashboardDailyPoint = {
  date: string;
  label: string;
  value: number;
};

export type DashboardMatchBucket = {
  label: string;
  value: number;
};

export type DashboardAnalytics = {
  jobsFound: DashboardChartState<DashboardDailyPoint>;
  matchDistribution: DashboardChartState<DashboardMatchBucket>;
  companyResearch: DashboardChartState<DashboardDailyPoint>;
};

const SCORE_BUCKETS = [
  { label: "50-59%", minimum: 50, maximum: 59 },
  { label: "60-69%", minimum: 60, maximum: 69 },
  { label: "70-79%", minimum: 70, maximum: 79 },
  { label: "80-89%", minimum: 80, maximum: 89 },
  { label: "90-100%", minimum: 90, maximum: 100 },
] as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readResults(value: unknown): unknown[][] | null {
  if (!isRecord(value) || !Array.isArray(value.results)) return null;
  return value.results.every(Array.isArray) ? value.results as unknown[][] : null;
}

function readCount(value: unknown): number | null {
  const count = typeof value === "number" ? value : typeof value === "string" ? Number(value) : NaN;
  return Number.isSafeInteger(count) && count >= 0 ? count : null;
}

function dateInIndia(value: Date): string {
  const parts = new Intl.DateTimeFormat("en", {
    timeZone: DASHBOARD_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(value);
  const part = (type: string) => parts.find((entry) => entry.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
}

function dateBefore(date: string, days: number): string {
  const [year, month, day] = date.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day - days)).toISOString().slice(0, 10);
}

function sqlString(value: string): string {
  return `'${value.replaceAll("\\", "\\\\").replaceAll("'", "\\'")}'`;
}

async function queryPostHog(query: string, host: string, apiKey: string): Promise<unknown | null> {
  try {
    const response = await fetch(`${host.replace(/\/$/, "")}/api/projects/${POSTHOG_PROJECT_ID}/query/`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ query: { kind: "HogQLQuery", query } }),
      cache: "no-store",
      signal: AbortSignal.timeout(12_000),
    });

    if (!response.ok) {
      console.error("[dashboard/analytics] PostHog query returned an error", { status: response.status });
      return null;
    }

    return await response.json() as unknown;
  } catch (error) {
    console.error("[dashboard/analytics] PostHog query failed", error instanceof Error ? error.name : "Unknown error");
    return null;
  }
}

function makeDailyPoints(results: unknown[][], days: number, now: Date): DashboardChartState<DashboardDailyPoint> {
  const values = new Map<string, number>();
  for (const row of results) {
    const date = typeof row[0] === "string" ? row[0].slice(0, 10) : "";
    const value = readCount(row[1]);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || value === null) return { status: "unavailable", data: [] };
    values.set(date, value);
  }

  const today = dateInIndia(now);
  const data = Array.from({ length: days }, (_, index) => {
    const date = dateBefore(today, days - 1 - index);
    const dayDate = new Date(`${date}T00:00:00.000Z`);
    return {
      date,
      label: new Intl.DateTimeFormat("en", {
        month: "short",
        day: "numeric",
        timeZone: "UTC",
      }).format(dayDate),
      value: values.get(date) ?? 0,
    };
  });

  return data.some((point) => point.value > 0)
    ? { status: "data", data }
    : { status: "empty", data: [] };
}

function makeScoreBuckets(results: unknown[][]): DashboardChartState<DashboardMatchBucket> {
  const row = results[0];
  if (!row || row.length < SCORE_BUCKETS.length) return { status: "unavailable", data: [] };
  const values = row.slice(0, SCORE_BUCKETS.length).map(readCount);
  if (values.some((value) => value === null)) return { status: "unavailable", data: [] };
  const data = SCORE_BUCKETS.map((bucket, index) => ({ label: bucket.label, value: values[index] ?? 0 }));
  return data.some((bucket) => bucket.value > 0)
    ? { status: "data", data }
    : { status: "empty", data: [] };
}

export async function getDashboardAnalytics(userId: string, now = new Date()): Promise<DashboardAnalytics> {
  const apiKey = process.env.POSTHOG_PERSONAL_API_KEY;
  const host = process.env.NEXT_PUBLIC_POSTHOG_HOST;
  if (!apiKey || !host) {
    console.error("[dashboard/analytics] POSTHOG_PERSONAL_API_KEY or NEXT_PUBLIC_POSTHOG_HOST is not configured");
    return {
      jobsFound: { status: "unavailable", data: [] },
      matchDistribution: { status: "unavailable", data: [] },
      companyResearch: { status: "unavailable", data: [] },
    };
  }

  const start30Days = `${dateBefore(dateInIndia(now), 29)} 00:00:00`;
  const start7Days = `${dateBefore(dateInIndia(now), 6)} 00:00:00`;
  const distinctId = sqlString(userId);
  const timeFilter = (start: string) => `timestamp >= toDateTime(${sqlString(start)}, '${DASHBOARD_TIME_ZONE}') AND timestamp <= now()`;

  const jobsQuery = `SELECT toString(toDate(toTimeZone(timestamp, '${DASHBOARD_TIME_ZONE}'))) AS day, count() AS total FROM events WHERE event = 'job_found' AND distinct_id = ${distinctId} AND ${timeFilter(start30Days)} GROUP BY day ORDER BY day`;
  const researchQuery = `SELECT toString(toDate(toTimeZone(timestamp, '${DASHBOARD_TIME_ZONE}'))) AS day, count() AS total FROM events WHERE event = 'company_researched' AND distinct_id = ${distinctId} AND ${timeFilter(start7Days)} GROUP BY day ORDER BY day`;
  const scoreCounts = SCORE_BUCKETS.map(({ minimum, maximum }) => `countIf(properties.matchScore >= ${minimum} AND properties.matchScore <= ${maximum})`);
  const scoreQuery = `SELECT ${scoreCounts.join(", ")} FROM events WHERE event = 'job_found' AND distinct_id = ${distinctId} AND ${timeFilter(start30Days)}`;

  const [jobsResponse, scoreResponse, researchResponse] = await Promise.all([
    queryPostHog(jobsQuery, host, apiKey),
    queryPostHog(scoreQuery, host, apiKey),
    queryPostHog(researchQuery, host, apiKey),
  ]);

  const jobsResults = jobsResponse === null ? null : readResults(jobsResponse);
  const scoreResults = scoreResponse === null ? null : readResults(scoreResponse);
  const researchResults = researchResponse === null ? null : readResults(researchResponse);

  return {
    jobsFound: jobsResults === null ? { status: "unavailable", data: [] } : makeDailyPoints(jobsResults, 30, now),
    matchDistribution: scoreResults === null ? { status: "unavailable", data: [] } : makeScoreBuckets(scoreResults),
    companyResearch: researchResults === null ? { status: "unavailable", data: [] } : makeDailyPoints(researchResults, 7, now),
  };
}
