import type { SupabaseClient } from "@supabase/supabase-js";
import { formatSalary, normalizeJobType, searchAdzunaJobs, type AdzunaCountry } from "@/lib/adzuna";
import { scoreJobsWithGemini } from "@/agent/matcher";
import type { JobSearchRow } from "@/types/jobs";

type ProfileRow = {
  current_title: string | null;
  experience_level: string | null;
  years_experience: number | null;
  skills: string[] | null;
  industries: string[] | null;
  work_experience: unknown;
};

type DiscoverJobsInput = {
  supabase: SupabaseClient;
  userId: string;
  runId: string;
  jobTitle: string;
  location: string;
  country: AdzunaCountry;
};

type DiscoveryFailure = {
  success: false;
  reason: "profile" | "adzuna" | "gemini" | "database";
  message: string;
};

type DiscoverySuccess = {
  success: true;
  jobs: JobSearchRow[];
  totalCount: number;
};

type DiscoveryResult = DiscoveryFailure | DiscoverySuccess;

type ProfileWorkExperience = {
  company: string;
  title: string;
  responsibilities: string;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function stringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string").map((item) => item.trim()).filter(Boolean);
}

function parseWorkExperience(value: unknown): ProfileWorkExperience[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (!isRecord(item)) return [];
    const company = typeof item.company === "string" ? item.company.trim() : "";
    const title = typeof item.title === "string" ? item.title.trim() : "";
    const responsibilities = typeof item.responsibilities === "string" ? item.responsibilities.trim() : "";
    if (!company && !title && !responsibilities) return [];
    return [{ company, title, responsibilities }];
  });
}

async function logAgentFailure(
  supabase: SupabaseClient,
  runId: string,
  userId: string,
  message: string,
): Promise<void> {
  try {
    const { error } = await supabase.from("agent_logs").insert({
      run_id: runId,
      user_id: userId,
      level: "error",
      message,
    });
    if (error) console.error("[agent/adzuna] Could not write agent log", error);
  } catch (error) {
    console.error("[agent/adzuna] Could not write agent log", error);
  }
}

export async function discoverAndSaveJobs(input: DiscoverJobsInput): Promise<DiscoveryResult> {
  const { supabase, userId, runId, jobTitle, location, country } = input;
  let profileData: unknown;
  let profileError: unknown;
  try {
    const result = await supabase
      .from("profiles")
      .select("current_title, experience_level, years_experience, skills, industries, work_experience")
      .eq("id", userId)
      .maybeSingle();
    profileData = result.data;
    profileError = result.error;
  } catch (error) {
    profileError = error;
  }

  if (profileError || !isRecord(profileData)) {
    await logAgentFailure(supabase, runId, userId, "Could not load the candidate profile for matching.");
    return {
      success: false,
      reason: "profile",
      message: "Your profile could not be loaded. Please refresh and try again.",
    };
  }

  const profile: ProfileRow = {
    current_title: typeof profileData.current_title === "string" ? profileData.current_title : null,
    experience_level: typeof profileData.experience_level === "string" ? profileData.experience_level : null,
    years_experience: typeof profileData.years_experience === "number" ? profileData.years_experience : null,
    skills: Array.isArray(profileData.skills) ? stringArray(profileData.skills) : null,
    industries: Array.isArray(profileData.industries) ? stringArray(profileData.industries) : null,
    work_experience: profileData.work_experience,
  };
  let searchResult;
  try {
    searchResult = await searchAdzunaJobs(jobTitle, location, country);
  } catch (error) {
    console.error("[agent/adzuna] Adzuna search failed", error instanceof Error ? error.message : "Unknown error");
    await logAgentFailure(supabase, runId, userId, "Adzuna job search failed.");
    return {
      success: false,
      reason: "adzuna",
      message: "Job search is unavailable right now. Please try again shortly.",
    };
  }

  if (searchResult.jobs.length === 0) {
    return { success: true, jobs: [], totalCount: searchResult.totalCount };
  }

  const candidates = searchResult.jobs.map((job) => ({
    id: job.id,
    title: job.title,
    company: job.company,
    location: job.location,
    description: job.description,
  }));
  let matches;
  try {
    matches = await scoreJobsWithGemini(candidates, {
      searchedJobTitle: jobTitle,
      currentTitle: typeof profile.current_title === "string" ? profile.current_title : "",
      experienceLevel: typeof profile.experience_level === "string" ? profile.experience_level : "",
      yearsExperience: typeof profile.years_experience === "number" ? profile.years_experience : null,
      skills: stringArray(profile.skills),
      industries: stringArray(profile.industries),
      workExperience: parseWorkExperience(profile.work_experience),
    });
  } catch (error) {
    console.error("[agent/adzuna] Gemini matching failed", error instanceof Error ? error.message : "Unknown error");
    await logAgentFailure(supabase, runId, userId, "Gemini job matching failed.");
    return {
      success: false,
      reason: "gemini",
      message: "Gemini could not score these jobs. Your free-tier limit may be reached; try again later.",
    };
  }

  const matchesById = new Map(matches.map((match) => [match.jobId, match]));
  const foundAt = new Date().toISOString();
  const records = [];
  for (const job of searchResult.jobs) {
    const match = matchesById.get(job.id);
    if (!match) {
      await logAgentFailure(supabase, runId, userId, "Gemini returned an incomplete match set.");
      return {
        success: false,
        reason: "gemini",
        message: "Gemini returned incomplete scores. Please try the search again.",
      };
    }
    records.push({
      user_id: userId,
      run_id: runId,
      source: "search",
      source_url: job.redirectUrl,
      external_apply_url: job.redirectUrl,
      title: job.title,
      company: job.company,
      location: job.location || null,
      salary: formatSalary(job.salaryMin, job.salaryMax, country),
      job_type: normalizeJobType(job.contractType),
      about_role: job.description || null,
      match_score: match.matchScore,
      match_reason: match.matchReason,
      matched_skills: match.matchedSkills,
      missing_skills: match.missingSkills,
      found_at: foundAt,
    });
  }

  const { data: savedJobs, error: saveError } = await supabase
    .from("jobs")
    .insert(records)
    .select("id, company, title, match_score, salary, found_at");

  if (saveError || !savedJobs || savedJobs.length !== records.length) {
    console.error("[agent/adzuna] Could not save scored jobs", saveError);
    await logAgentFailure(supabase, runId, userId, "Scored jobs could not be saved.");
    return {
      success: false,
      reason: "database",
      message: "The scored jobs could not be saved. Please try again.",
    };
  }

  const jobs: JobSearchRow[] = savedJobs.map((job) => ({
    id: job.id,
    company: job.company,
    title: job.title,
    match_score: job.match_score,
    salary: job.salary,
    found_at: job.found_at,
  }));

  return {
    success: true,
    jobs: jobs.sort((first, second) => (second.match_score ?? 0) - (first.match_score ?? 0)),
    totalCount: searchResult.totalCount,
  };
}
