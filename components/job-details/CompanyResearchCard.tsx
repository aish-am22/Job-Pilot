"use client";

import { useState } from "react";
import type { CompanyResearchDossier } from "@/types/jobs";

type CompanyResearchCardProps = {
  jobId: string;
  initialDossier: CompanyResearchDossier | null;
};

type ResearchResponse =
  | { success: true; data: { dossier: CompanyResearchDossier } }
  | { success: false; error: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseDossier(value: unknown): CompanyResearchDossier | null {
  if (!isRecord(value)) return null;
  const stringKeys = ["companyOverview", "whyThisRole"] as const;
  const listKeys = ["techStack", "culture", "yourEdge", "gapsToAddress", "smartQuestions", "interviewPrep", "sources"] as const;
  if (stringKeys.some((key) => typeof value[key] !== "string")) return null;
  if (listKeys.some((key) => !Array.isArray(value[key]) || value[key].some((item) => typeof item !== "string"))) return null;

  return {
    companyOverview: value.companyOverview as string,
    techStack: value.techStack as string[],
    culture: value.culture as string[],
    whyThisRole: value.whyThisRole as string,
    yourEdge: value.yourEdge as string[],
    gapsToAddress: value.gapsToAddress as string[],
    smartQuestions: value.smartQuestions as string[],
    interviewPrep: value.interviewPrep as string[],
    sources: value.sources as string[],
  };
}

function parseResponse(value: unknown): ResearchResponse | null {
  if (!isRecord(value) || typeof value.success !== "boolean") return null;
  if (!value.success) return typeof value.error === "string" ? { success: false, error: value.error } : null;
  if (!isRecord(value.data)) return null;
  const dossier = parseDossier(value.data.dossier);
  return dossier ? { success: true, data: { dossier } } : null;
}

function safeSourceUrl(value: string): string | null {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : null;
  } catch {
    return null;
  }
}

function ResearchList({
  title,
  items,
  variant = "list",
  emphasis,
}: {
  title: string;
  items: string[];
  variant?: "list" | "tags";
  emphasis?: "edge" | "gap";
}) {
  return (
    <section className={`job-details-research-section${emphasis ? ` is-${emphasis}` : ""}`}>
      <h3>{title}</h3>
      {variant === "tags" && items.length > 0 ? (
        <ul className="job-details-research-tags">{items.map((item, index) => <li key={`${title}-${index}`}>{item}</li>)}</ul>
      ) : items.length > 0 ? (
        <ul>{items.map((item, index) => <li key={`${title}-${index}`}>{item}</li>)}</ul>
      ) : <p className="job-details-research-no-items">No specific details were identified.</p>}
    </section>
  );
}

export function CompanyResearchCard({ jobId, initialDossier }: CompanyResearchCardProps) {
  const [dossier, setDossier] = useState(initialDossier);
  const [isResearching, setIsResearching] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function startResearch(): Promise<void> {
    if (isResearching) return;
    setIsResearching(true);
    setError(null);
    try {
      const response = await fetch("/api/agent/research", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobId }),
      });
      const body: unknown = await response.json();
      const result = parseResponse(body);
      if (!result) {
        setError("Research could not be completed. Please try again.");
      } else if (!result.success) {
        setError(result.error);
      } else {
        setDossier(result.data.dossier);
      }
    } catch (requestError) {
      console.error("[CompanyResearchCard] Research request failed", requestError);
      setError("Research could not be completed. Check your connection and try again.");
    } finally {
      setIsResearching(false);
    }
  }

  return (
    <section className="job-details-card job-details-research-card" aria-labelledby="company-research-heading" aria-busy={isResearching}>
      <div className="job-details-research-heading">
        <h2 id="company-research-heading">
          <span className="job-details-section-icon job-details-meta-accent" aria-hidden="true"><svg viewBox="0 0 24 24"><rect x="5" y="4" width="14" height="17" rx="1.5" /><path d="M9 8h2m2 0h2M9 12h2m2 0h2M9 16h2m2 0h2M10 21v-3h4v3" /></svg></span>
          Company Research
        </h2>
        <button className="job-details-research-button" type="button" onClick={() => void startResearch()} disabled={isResearching}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.3" /><path d="m16 16 4 4" /></svg>
          {isResearching ? "Researching..." : dossier ? "Research again" : "Research Company"}
        </button>
      </div>

      {isResearching && <p className="job-details-research-status" role="status">Researching company pages and preparing your role-specific briefing...</p>}
      {error && <p className="job-details-research-error" role="alert">{error}</p>}

      {dossier ? (
        <div className="job-details-research-body">
          <section className="job-details-research-section">
            <h3>Company Overview</h3>
            <p>{dossier.companyOverview}</p>
          </section>
          <section className="job-details-research-section">
            <h3>Why This Role</h3>
            <p>{dossier.whyThisRole}</p>
          </section>
          <ResearchList title="Tech Stack" items={dossier.techStack} variant="tags" />
          <ResearchList title="Culture" items={dossier.culture} />
          <ResearchList title="Your Edge" items={dossier.yourEdge} emphasis="edge" />
          <ResearchList title="Gaps to Address" items={dossier.gapsToAddress} emphasis="gap" />
          <ResearchList title="Smart Questions" items={dossier.smartQuestions} />
          <ResearchList title="Interview Prep" items={dossier.interviewPrep} />
          <section className="job-details-research-section job-details-research-sources">
            <h3>Sources</h3>
            {dossier.sources.length > 0 ? (
              <ul>{dossier.sources.map((source) => {
                const url = safeSourceUrl(source);
                return <li key={source}>{url ? <a href={url} target="_blank" rel="noopener noreferrer">{new URL(url).hostname}</a> : source}</li>;
              })}</ul>
            ) : <p className="job-details-research-no-items">No company website pages were available; this briefing uses the saved job and profile.</p>}
          </section>
        </div>
      ) : (
        <div className="job-details-research-empty">
          <span className="job-details-research-empty-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><rect x="5" y="4" width="14" height="17" rx="1.5" /><path d="M9 8h2m2 0h2M9 12h2m2 0h2M9 16h2m2 0h2M10 21v-3h4v3" /></svg></span>
          <strong>{isResearching ? "Research in progress" : "No research yet"}</strong>
          <p>Get company context and interview preparation tailored to your profile.</p>
        </div>
      )}
    </section>
  );
}
