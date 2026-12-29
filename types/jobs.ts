export type JobSearchRow = {
  id: string;
  company: string;
  title: string;
  match_score: number | null;
  salary: string | null;
  found_at: string;
};

export type JobDetailsRow = {
  id: string;
  title: string;
  company: string;
  location: string | null;
  salary: string | null;
  job_type: string | null;
  about_role: string | null;
  responsibilities: string[];
  requirements: string[];
  nice_to_have: string[];
  benefits: string[];
  about_company: string | null;
  match_score: number | null;
  match_reason: string | null;
  matched_skills: string[];
  missing_skills: string[];
  company_research: CompanyResearchDossier | null;
  external_apply_url: string | null;
  found_at: string | null;
};

export type CompanyResearchDossier = {
  companyOverview: string;
  techStack: string[];
  culture: string[];
  whyThisRole: string;
  yourEdge: string[];
  gapsToAddress: string[];
  smartQuestions: string[];
  interviewPrep: string[];
  sources: string[];
};

export type JobMatch = {
  jobId: string;
  matchScore: number;
  matchReason: string;
  matchedSkills: string[];
  missingSkills: string[];
};

export type JobSearchSuccess = {
  success: true;
  data: {
    jobs: JobSearchRow[];
    message: string;
    runId: string;
  };
};

export type JobSearchFailure = {
  success: false;
  error: string;
};

export type JobSearchResponse = JobSearchSuccess | JobSearchFailure;
