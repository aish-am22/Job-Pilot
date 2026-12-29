import Link from "next/link";
import type { ReactNode } from "react";
import { CompanyResearchCard } from "@/components/job-details/CompanyResearchCard";
import type { JobDetailsRow } from "@/types/jobs";

type JobDetailsProps = { job: JobDetailsRow };

function safeExternalUrl(value: string | null): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : null;
  } catch {
    return null;
  }
}

function formatFoundAt(value: string | null): string {
  if (!value) return "Not listed";
  const foundAt = new Date(value);
  if (Number.isNaN(foundAt.getTime())) return "Not listed";
  const seconds = Math.max(0, Math.floor((Date.now() - foundAt.getTime()) / 1000));
  if (seconds < 60) return "Just now";
  if (seconds < 3600) return `${Math.floor(seconds / 60)} ${Math.floor(seconds / 60) === 1 ? "minute" : "minutes"} ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)} ${Math.floor(seconds / 3600) === 1 ? "hour" : "hours"} ago`;
  if (seconds < 604800) return `${Math.floor(seconds / 86400)} ${Math.floor(seconds / 86400) === 1 ? "day" : "days"} ago`;
  return new Intl.DateTimeFormat("en", { month: "short", day: "numeric", year: "numeric" }).format(foundAt);
}

function jobTypeLabel(value: string | null): string {
  if (!value) return "Not listed";
  return value.replace(/[_-]/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function scoreTone(score: number | null): string {
  if (score === null) return "job-details-score-muted";
  if (score >= 70) return "job-details-score-success";
  if (score >= 50) return "job-details-score-warning";
  return "job-details-score-muted";
}

function MetaCard({ icon, value, label, tone }: { icon: ReactNode; value: string; label: string; tone: string }) {
  return (
    <article className="job-details-meta-card">
      <span className={`job-details-meta-icon ${tone}`} aria-hidden="true">{icon}</span>
      <span className="job-details-meta-copy"><strong title={value}>{value}</strong><span>{label}</span></span>
    </article>
  );
}

export function JobDetails({ job }: JobDetailsProps) {
  const applyUrl = safeExternalUrl(job.external_apply_url);
  const matchedSkills = job.matched_skills;
  const missingSkills = job.missing_skills;
  const description = job.about_role || job.responsibilities.join("\n\n") || job.requirements.join("\n\n");
  const isDescriptionPreview = /(?:\.\.\.|…)\s*$/.test(description);
  const tone = scoreTone(job.match_score);

  return (
    <div className="job-details-content">
      <Link className="job-details-back" href="/find-jobs">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m14.5 5-7 7 7 7" /></svg>
        Back to Jobs
      </Link>

      <section className="job-details-header-card" aria-labelledby="job-details-title">
        <span className="job-details-company-mark" aria-hidden="true"><svg viewBox="0 0 24 24"><rect x="5" y="4" width="14" height="17" rx="1.5" /><path d="M9 8h2m2 0h2M9 12h2m2 0h2M9 16h2m2 0h2M10 21v-3h4v3" /></svg></span>
        <div className="job-details-heading-copy">
          <h1 id="job-details-title">{job.title}</h1>
          <p><span>{job.company}</span><span aria-hidden="true">•</span><span className={`job-details-match-pill ${tone}`}>{job.match_score === null ? "Match score unavailable" : `${job.match_score}% Match Score`}</span></p>
        </div>
        {applyUrl ? (
          <a className="job-details-post-link" href={applyUrl} target="_blank" rel="noopener noreferrer">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9" /><path d="M18 13v5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h5" /></svg>
            View Job Post
          </a>
        ) : <span className="job-details-post-unavailable">Job post link unavailable</span>}
      </section>

      <section className="job-details-meta-grid" aria-label="Job information">
        <MetaCard tone="job-details-meta-success" label="Salary Est." value={job.salary ?? "Not listed"} icon={<svg viewBox="0 0 24 24"><path d="M12 3v18m5-14H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" /></svg>} />
        <MetaCard tone="job-details-meta-info" label="Location" value={job.location ?? "Not listed"} icon={<svg viewBox="0 0 24 24"><path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z" /><circle cx="12" cy="10" r="2.3" /></svg>} />
        <MetaCard tone="job-details-meta-accent" label="Job Type" value={jobTypeLabel(job.job_type)} icon={<svg viewBox="0 0 24 24"><rect x="3" y="7" width="18" height="13" rx="2" /><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12h18m-11 0v2h4v-2" /></svg>} />
        <MetaCard tone="job-details-meta-neutral" label="Date Found" value={formatFoundAt(job.found_at)} icon={<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M7 3v4m10-4v4M3 10h18" /></svg>} />
      </section>

      <section className="job-details-card job-details-reason-card">
        <h2><span className="job-details-section-icon job-details-meta-success" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z" /><path d="m19 15 .7 2.3L22 18l-2.3.7L19 21l-.7-2.3L16 18l2.3-.7L19 15Z" /></svg></span>AI Match Reasoning</h2>
        <p>{job.match_reason ?? "A match explanation is not available for this job yet."}</p>
      </section>

      <section className="job-details-card">
        <h2 className="job-details-eyebrow">Required Skills vs Your Profile</h2>
        <div className="job-details-skill-group">
          <p>You have</p>
          {matchedSkills.length > 0 ? <ul className="job-details-skills">{matchedSkills.map((skill) => <li className="job-details-skill-matched" key={`matched-${skill}`}><svg viewBox="0 0 20 20" aria-hidden="true"><path d="m4 10 4 4 8-8" /></svg>{skill}</li>)}</ul> : <span className="job-details-empty-copy">No matching skills were identified.</span>}
        </div>
        <div className="job-details-skill-group">
          <p>Gap skills</p>
          {missingSkills.length > 0 ? <ul className="job-details-skills">{missingSkills.map((skill) => <li className="job-details-skill-gap" key={`missing-${skill}`}><svg viewBox="0 0 20 20" aria-hidden="true"><path d="m5 5 10 10m0-10L5 15" /></svg>{skill}</li>)}</ul> : <span className="job-details-empty-copy">No gap skills were identified.</span>}
        </div>
      </section>

      <section className="job-details-card job-details-description-card">
        <h2><span className="job-details-section-icon job-details-meta-neutral" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M7 3h7l5 5v13H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z" /><path d="M14 3v6h5M9 13h6m-6 4h6" /></svg></span>Job Description</h2>
        <div className="job-details-description">{description || "No job description was provided."}</div>
        {isDescriptionPreview && applyUrl && (
          <div className="job-details-description-preview">
            <p>Adzuna provides a short description preview. Open the job post to read the full description.</p>
            <a href={applyUrl} target="_blank" rel="noopener noreferrer">Read full job description <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9" /><path d="M18 13v5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h5" /></svg></a>
          </div>
        )}
      </section>

      <CompanyResearchCard jobId={job.id} initialDossier={job.company_research} />

      {applyUrl ? <a className="job-details-apply-button" href={applyUrl} target="_blank" rel="noopener noreferrer">Apply Now at {job.company}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9" /><path d="M18 13v5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h5" /></svg></a> : <span className="job-details-apply-button is-unavailable">Application link unavailable</span>}
    </div>
  );
}
