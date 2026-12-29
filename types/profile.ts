export type ExperienceLevel = "junior" | "mid" | "senior" | "lead";
export type RemotePreference = "remote" | "onsite" | "hybrid" | "any";
export type WorkAuthorization = "citizen" | "permanent_resident" | "visa_required";

export type WorkExperience = {
  id: string;
  company: string;
  title: string;
  start_date: string;
  end_date: string;
  currently_working: boolean;
  responsibilities: string;
};

export type EducationDetails = {
  degree: string;
  field_of_study: string;
  institution: string;
  graduation_year: string;
};

export type ProfileFormValues = {
  full_name: string;
  email: string;
  phone: string;
  location: string;
  linkedin_url: string;
  portfolio_url: string;
  work_authorization: string;
  current_title: string;
  experience_level: string;
  years_experience: number | null;
  skills: string[];
  industries: string[];
  work_experience: WorkExperience[];
  education: EducationDetails;
  job_titles_seeking: string[];
  remote_preference: string;
  salary_expectation: string;
  preferred_locations: string[];
  resume_pdf_url: string | null;
};

export type ExtractedWorkExperience = Omit<WorkExperience, "id">;

export type ResumeProfileExtraction = Omit<
  ProfileFormValues,
  "email" | "resume_pdf_url" | "work_experience"
> & {
  work_experience: ExtractedWorkExperience[];
};

export type ProfileCompletion = {
  percentage: number;
  missingFields: string[];
  isComplete: boolean;
};

export type ProfileActionState = {
  status: "idle" | "success" | "error";
  message: string;
  completion: ProfileCompletion;
  values: ProfileFormValues;
  profileCompletedNow: boolean;
};
