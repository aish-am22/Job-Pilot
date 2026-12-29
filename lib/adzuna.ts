type AdzunaJob = {
  id: string;
  title: string;
  company: string;
  location: string;
  description: string;
  redirectUrl: string;
  salaryMin: number | null;
  salaryMax: number | null;
  contractType: string | null;
  created: string;
};

type AdzunaSearchResponse = {
  jobs: AdzunaJob[];
  totalCount: number;
};

const supportedCountries = ["us", "gb", "au", "ca", "in"] as const;
export type AdzunaCountry = (typeof supportedCountries)[number];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readString(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function readNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function parseAdzunaJob(value: unknown): AdzunaJob | null {
  if (!isRecord(value) || !isRecord(value.company) || !isRecord(value.location)) return null;

  const id = readString(value.id);
  const title = readString(value.title);
  const company = readString(value.company.display_name);
  const redirectUrl = readString(value.redirect_url);
  if (!id || !title || !company || !redirectUrl) return null;

  const contractType = readString(value.contract_type);
  return {
    id,
    title,
    company,
    location: readString(value.location.display_name),
    description: readString(value.description),
    redirectUrl,
    salaryMin: readNumber(value.salary_min),
    salaryMax: readNumber(value.salary_max),
    contractType: contractType || null,
    created: readString(value.created),
  };
}

function parseSearchResponse(value: unknown): AdzunaSearchResponse {
  if (!isRecord(value) || !Array.isArray(value.results)) {
    throw new Error("Adzuna returned an invalid response.");
  }

  const jobs = value.results
    .map(parseAdzunaJob)
    .filter((job): job is AdzunaJob => job !== null);

  return {
    jobs,
    totalCount: typeof value.count === "number" && Number.isFinite(value.count) ? value.count : jobs.length,
  };
}

export function detectAdzunaCountry(location: string): AdzunaCountry {
  const normalizedLocation = location.toLowerCase();
  if (/\b(india|hyderabad|bengaluru|bangalore|mumbai|delhi|pune|chennai|kolkata|gurgaon|gurugram|noida|ahmedabad|kochi|jaipur)\b/.test(normalizedLocation)) return "in";
  if (/\b(united kingdom|uk|great britain|england|scotland|wales|northern ireland)\b/.test(normalizedLocation)) return "gb";
  if (/\b(australia|australian)\b/.test(normalizedLocation)) return "au";
  if (/\b(canada|canadian)\b/.test(normalizedLocation)) return "ca";
  if (/\b(united states|usa|us)\b/.test(normalizedLocation)) return "us";
  return "us";
}

async function requestAdzunaJobs(
  searchTerms: string,
  location: string,
  country: AdzunaCountry,
): Promise<AdzunaSearchResponse> {
  const appId = process.env.ADZUNA_APP_ID;
  const appKey = process.env.ADZUNA_APP_KEY;
  if (!appId || !appKey) throw new Error("Adzuna is not configured.");

  const params = new URLSearchParams({
    app_id: appId,
    app_key: appKey,
    what: searchTerms,
    category: "it-jobs",
    results_per_page: "10",
    "content-type": "application/json",
  });
  if (location) params.set("where", location);

  const response = await fetch(`https://api.adzuna.com/v1/api/jobs/${country}/search/1?${params.toString()}`, {
    headers: { Accept: "application/json" },
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(`Adzuna request failed with status ${response.status}.`);
  }

  let responseBody: unknown;
  try {
    responseBody = await response.json();
  } catch {
    throw new Error("Adzuna returned invalid JSON.");
  }

  return parseSearchResponse(responseBody);
}

export async function searchAdzunaJobs(
  jobTitle: string,
  location: string,
  country: AdzunaCountry,
): Promise<AdzunaSearchResponse> {
  if (!location || /\bremote\b/i.test(jobTitle)) return requestAdzunaJobs(jobTitle, location, country);

  const [localResponse, remoteResponse] = await Promise.allSettled([
    requestAdzunaJobs(jobTitle, location, country),
    requestAdzunaJobs(`${jobTitle} remote`, "", country),
  ]);
  const localResults = localResponse.status === "fulfilled" ? localResponse.value : null;
  const remoteResults = remoteResponse.status === "fulfilled" ? remoteResponse.value : null;
  if (!localResults && !remoteResults) {
    if (localResponse.status === "rejected") throw localResponse.reason;
    throw new Error("Adzuna searches failed.");
  }
  if (!localResults) console.warn("[adzuna] Local search failed; returning remote search results.");
  if (!remoteResults) console.warn("[adzuna] Remote search failed; returning local search results.");
  const selected: AdzunaJob[] = [];
  const seen = new Set<string>();
  const addUnique = (jobs: AdzunaJob[]) => {
    for (const job of jobs) {
      if (selected.length >= 10) return;
      if (seen.has(job.id)) continue;
      seen.add(job.id);
      selected.push(job);
    }
  };
  const localJobs = localResults?.jobs ?? [];
  const remoteJobs = remoteResults?.jobs ?? [];
  addUnique(localJobs.slice(0, 6));
  addUnique(remoteJobs.slice(0, 4));
  addUnique([...localJobs, ...remoteJobs]);

  return {
    jobs: selected,
    totalCount: (localResults?.totalCount ?? 0) + (remoteResults?.totalCount ?? 0),
  };
}

export function formatSalary(
  salaryMin: number | null,
  salaryMax: number | null,
  country: AdzunaCountry,
): string | null {
  if (salaryMin === null && salaryMax === null) return null;

  const currencyByCountry: Record<AdzunaCountry, string> = {
    us: "USD",
    gb: "GBP",
    au: "AUD",
    ca: "CAD",
    in: "INR",
  };
  const formatter = new Intl.NumberFormat("en", {
    style: "currency",
    currency: currencyByCountry[country],
    maximumFractionDigits: 0,
  });
  if (salaryMin !== null && salaryMax !== null) {
    return `${formatter.format(salaryMin)} - ${formatter.format(salaryMax)}`;
  }
  return formatter.format(salaryMin ?? salaryMax ?? 0);
}

export function normalizeJobType(contractType: string | null): "fulltime" | "contract" {
  return contractType?.toLowerCase() === "contract" ? "contract" : "fulltime";
}

export type { AdzunaJob, AdzunaSearchResponse };
