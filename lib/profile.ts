import type {
  EducationDetails,
  ExperienceLevel,
  ProfileCompletion,
  ProfileFormValues,
  RemotePreference,
  WorkAuthorization,
  WorkExperience,
} from "@/types/profile";

export function createBlankWorkExperience(id: string): WorkExperience {
  return {
    id,
    company: "",
    title: "",
    start_date: "",
    end_date: "",
    currently_working: false,
    responsibilities: "",
  };
}

export function createEmptyProfileValues(email: string, fullName: string): ProfileFormValues {
  return {
    full_name: fullName,
    email,
    phone: "",
    location: "",
    linkedin_url: "",
    portfolio_url: "",
    work_authorization: "",
    current_title: "",
    experience_level: "",
    years_experience: null,
    skills: [],
    industries: [],
    work_experience: [createBlankWorkExperience("1")],
    education: {
      degree: "",
      field_of_study: "",
      institution: "",
      graduation_year: "",
    },
    job_titles_seeking: [],
    remote_preference: "",
    salary_expectation: "",
    preferred_locations: [],
    resume_pdf_url: null,
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function textArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === "string") : [];
}

function isExperienceLevel(value: unknown): value is ExperienceLevel {
  return value === "junior" || value === "mid" || value === "senior" || value === "lead";
}

function isRemotePreference(value: unknown): value is RemotePreference {
  return value === "remote" || value === "onsite" || value === "hybrid" || value === "any";
}

function isWorkAuthorization(value: unknown): value is WorkAuthorization {
  return value === "citizen" || value === "permanent_resident" || value === "visa_required";
}

function parseWorkExperience(value: unknown, index: number): WorkExperience | null {
  if (!isRecord(value)) return null;

  const currentlyWorking = value.currently_working === true;
  return {
    id: text(value.id) || String(index + 1),
    company: text(value.company),
    title: text(value.title),
    start_date: text(value.start_date),
    end_date: text(value.end_date),
    currently_working: currentlyWorking,
    responsibilities: text(value.responsibilities),
  };
}

function parseEducation(value: unknown): EducationDetails {
  if (!isRecord(value)) {
    return { degree: "", field_of_study: "", institution: "", graduation_year: "" };
  }

  return {
    degree: text(value.degree),
    field_of_study: text(value.field_of_study),
    institution: text(value.institution),
    graduation_year: text(value.graduation_year),
  };
}

export function parseProfileRecord(value: unknown, email: string, fallbackName: string): ProfileFormValues {
  if (!isRecord(value)) return createEmptyProfileValues(email, fallbackName);

  const workExperience = Array.isArray(value.work_experience)
    ? value.work_experience.map(parseWorkExperience).filter((role): role is WorkExperience => role !== null)
    : [];

  return {
    full_name: text(value.full_name) || fallbackName,
    email: text(value.email) || email,
    phone: text(value.phone),
    location: text(value.location),
    linkedin_url: text(value.linkedin_url),
    portfolio_url: text(value.portfolio_url),
    work_authorization: isWorkAuthorization(value.work_authorization) ? value.work_authorization : "",
    current_title: text(value.current_title),
    experience_level: isExperienceLevel(value.experience_level) ? value.experience_level : "",
    years_experience: typeof value.years_experience === "number" ? value.years_experience : null,
    skills: textArray(value.skills),
    industries: textArray(value.industries),
    work_experience: workExperience.length > 0 ? workExperience : [createBlankWorkExperience("1")],
    education: parseEducation(value.education),
    job_titles_seeking: textArray(value.job_titles_seeking),
    remote_preference: isRemotePreference(value.remote_preference) ? value.remote_preference : "",
    salary_expectation: text(value.salary_expectation),
    preferred_locations: textArray(value.preferred_locations),
    resume_pdf_url: text(value.resume_pdf_url) || null,
  };
}

function hasRoleContent(role: WorkExperience): boolean {
  return Boolean(role.company || role.title || role.start_date || role.end_date || role.responsibilities || role.currently_working);
}

function isCompleteRole(role: WorkExperience): boolean {
  return Boolean(
    role.company.trim() &&
      role.title.trim() &&
      role.start_date.trim() &&
      role.responsibilities.trim() &&
      (role.currently_working || role.end_date.trim()),
  );
}

export function getProfileCompletion(profile: ProfileFormValues): ProfileCompletion {
  const roles = profile.work_experience.filter(hasRoleContent);
  const checks: Array<[string, boolean]> = [
    ["Name", Boolean(profile.full_name.trim())],
    ["Phone", Boolean(profile.phone.trim())],
    ["Location", Boolean(profile.location.trim())],
    ["Current title", Boolean(profile.current_title.trim())],
    ["Experience level", Boolean(profile.experience_level)],
    ["Years of experience", profile.years_experience !== null && profile.years_experience >= 0],
    ["Skills", profile.skills.some((skill) => skill.trim())],
    ["Work experience", roles.length > 0 && roles.length === profile.work_experience.length && roles.every(isCompleteRole)],
    ["Education", Boolean(profile.education.degree.trim() && profile.education.field_of_study.trim() && profile.education.institution.trim() && profile.education.graduation_year.trim())],
    ["Job titles", profile.job_titles_seeking.some((title) => title.trim())],
    ["Remote preference", Boolean(profile.remote_preference)],
  ];
  const missingFields = checks.filter(([, complete]) => !complete).map(([label]) => label);

  return {
    percentage: Math.round(((checks.length - missingFields.length) / checks.length) * 100),
    missingFields,
    isComplete: missingFields.length === 0,
  };
}
