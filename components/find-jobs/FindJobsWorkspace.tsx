"use client";

import Link from "next/link";
import { SelectDropdown } from "@/components/ui/SelectDropdown";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import type { JobSearchResponse, JobSearchRow } from "@/types/jobs";

type FindJobsWorkspaceProps = {
  initialJobs: JobSearchRow[];
  initialMessage: string | null;
  initialError: string | null;
  matchFilter: "all" | "high" | "low";
  sortOrder: "score" | "newest" | "oldest";
  searchQuery: string;
  currentPage: number;
  pageCount: number;
  totalCount: number;
};

type ListingState = {
  query: string;
  filter: "all" | "high" | "low";
  sort: "score" | "newest" | "oldest";
  page: number;
};

function createListingHref(state: ListingState): string {
  const params = new URLSearchParams();
  if (state.query) params.set("q", state.query);
  if (state.filter !== "all") params.set("match", state.filter);
  if (state.sort !== "score") params.set("sort", state.sort);
  if (state.page > 1) params.set("page", String(state.page));
  const queryString = params.toString();
  return queryString ? `/find-jobs?${queryString}` : "/find-jobs";
}

function getVisiblePages(currentPage: number, pageCount: number): Array<number | "ellipsis"> {
  if (pageCount <= 5) return Array.from({ length: pageCount }, (_, index) => index + 1);
  if (currentPage <= 3) return [1, 2, 3, 4, "ellipsis", pageCount];
  if (currentPage >= pageCount - 2) {
    return [1, "ellipsis", pageCount - 3, pageCount - 2, pageCount - 1, pageCount];
  }
  return [1, "ellipsis", currentPage - 1, currentPage, currentPage + 1, "ellipsis", pageCount];
}

function parseMatchFilter(value: string): "all" | "high" | "low" {
  if (value === "high" || value === "low") return value;
  return "all";
}

function parseSortOrder(value: string): "score" | "newest" | "oldest" {
  if (value === "newest" || value === "oldest") return value;
  return "score";
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseResponse(value: unknown): JobSearchResponse | null {
  if (!isRecord(value) || typeof value.success !== "boolean") return null;
  if (!value.success) {
    return typeof value.error === "string" ? { success: false, error: value.error } : null;
  }
  if (!isRecord(value.data) || !Array.isArray(value.data.jobs) || typeof value.data.message !== "string") return null;

  const jobs: JobSearchRow[] = [];
  for (const item of value.data.jobs) {
    if (
      !isRecord(item) || typeof item.id !== "string" || typeof item.company !== "string" ||
      typeof item.title !== "string" || typeof item.found_at !== "string" ||
      (typeof item.match_score !== "number" && item.match_score !== null) ||
      (typeof item.salary !== "string" && item.salary !== null)
    ) {
      return null;
    }
    jobs.push({
      id: item.id,
      company: item.company,
      title: item.title,
      match_score: item.match_score,
      salary: item.salary,
      found_at: item.found_at,
    });
  }

  return {
    success: true,
    data: {
      jobs,
      message: value.data.message,
      runId: typeof value.data.runId === "string" ? value.data.runId : "",
    },
  };
}

function scoreTone(score: number | null): string {
  if (score === null) return "find-jobs-score-muted";
  if (score >= 90) return "find-jobs-score-green";
  if (score >= 80) return "find-jobs-score-blue";
  return "find-jobs-score-orange";
}

function formatFoundAt(value: string): string {
  const foundAt = new Date(value);
  if (Number.isNaN(foundAt.getTime())) return "Recently";
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(foundAt);
}

export function FindJobsWorkspace({
  initialJobs,
  initialMessage,
  initialError,
  matchFilter,
  sortOrder,
  searchQuery,
  currentPage,
  pageCount,
  totalCount,
}: FindJobsWorkspaceProps) {
  const router = useRouter();
  const [jobs, setJobs] = useState(initialJobs);
  const [jobTitle, setJobTitle] = useState("");
  const [location, setLocation] = useState("Hyderabad, India");
  const [message, setMessage] = useState(initialMessage);
  const [errorMessage, setErrorMessage] = useState(initialError);
  const [isSearching, setIsSearching] = useState(false);
  const [filterQuery, setFilterQuery] = useState(searchQuery);

  useEffect(() => {
    setJobs(initialJobs);
  }, [initialJobs]);

  useEffect(() => {
    setMessage(initialMessage);
    setErrorMessage(initialError);
  }, [initialError, initialMessage]);

  useEffect(() => {
    setFilterQuery(searchQuery);
  }, [searchQuery]);

  function navigateToListing(nextState: Partial<ListingState>): void {
    router.push(createListingHref({
      query: filterQuery,
      filter: matchFilter,
      sort: sortOrder,
      page: currentPage,
      ...nextState,
    }));
  }

  function submitFilterSearch(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    navigateToListing({ page: 1 });
  }

  async function submitSearch(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (isSearching) return;

    setIsSearching(true);
    setErrorMessage(null);
    setMessage(null);

    try {
      const response = await fetch("/api/agent/find", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobTitle, location }),
      });
      const responseBody: unknown = await response.json();
      const result = parseResponse(responseBody);
      if (!result) {
        setErrorMessage("Search could not be completed. Please try again.");
        return;
      }
      if (!result.success) {
        setErrorMessage(result.error);
        return;
      }

      setJobs(result.data.jobs);
      setMessage(result.data.message);
      setFilterQuery("");
      router.replace("/find-jobs");
      router.refresh();
    } catch (error) {
      console.error("[FindJobsWorkspace] Search request failed", error);
      setErrorMessage("Search could not be completed. Check your connection and try again.");
    } finally {
      setIsSearching(false);
    }
  }

  return (
    <div className="find-jobs-content">
      <section className="find-jobs-search-card" aria-label="Find jobs">
        <form className="find-jobs-search-form" onSubmit={(event) => void submitSearch(event)}>
          <label className="find-jobs-field">
            <span>Job title</span>
            <span className="find-jobs-input-wrap">
              <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.3" /><path d="m16 16 4 4" /></svg>
              <input
                type="search"
                placeholder="Frontend Engineer"
                value={jobTitle}
                onChange={(event) => setJobTitle(event.currentTarget.value)}
                aria-label="Job title"
                maxLength={100}
                required
              />
            </span>
          </label>
          <label className="find-jobs-field">
            <span>Location</span>
            <input
              type="text"
              placeholder="Hyderabad, India"
              value={location}
              onChange={(event) => setLocation(event.currentTarget.value)}
              aria-label="Location"
              maxLength={120}
            />
            <small className="find-jobs-field-hint">Also searches remote roles in the selected country</small>
          </label>
          <button className="find-jobs-submit" type="submit" disabled={isSearching}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.3" /><path d="m16 16 4 4" /></svg>
            {isSearching ? "Searching..." : "Find Jobs"}
          </button>
        </form>

        {message && (
          <div className="find-jobs-success" role="status">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3 1.7 5.3L19 10l-5.3 1.7L12 17l-1.7-5.3L5 10l5.3-1.7L12 3Z" /><path d="m19 15 .8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8L19 15Z" /><path d="m5 15 .5 1.5L7 17l-1.5.5L5 19l-.5-1.5L3 17l1.5-.5L5 15Z" /></svg>
            <span>{message}</span>
          </div>
        )}
        {errorMessage && <p className="find-jobs-error" role="alert">{errorMessage}</p>}
      </section>

      <section className="find-jobs-results-card" aria-label="Job matches" aria-busy={isSearching}>
        <div className="find-jobs-toolbar">
          <form className="find-jobs-filter-search" onSubmit={submitFilterSearch}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.3" /><path d="m16 16 4 4" /></svg>
            <input type="search" placeholder="Filter by company or role..." aria-label="Filter by company or role" value={filterQuery} onChange={(event) => setFilterQuery(event.currentTarget.value)} maxLength={100} />
            <button className="sr-only" type="submit">Apply search filter</button>
          </form>
          <div className="find-jobs-selects">
            <div className="find-jobs-select-wrap">
              <span className="sr-only" id="find-jobs-match-filter-label">Match filter</span>
              <SelectDropdown
                ariaLabelledBy="find-jobs-match-filter-label"
                className="find-jobs-filter-dropdown"
                onChange={(value) => navigateToListing({ filter: parseMatchFilter(value), page: 1 })}
                options={[{ value: "all", label: "All Matches" }, { value: "high", label: "High Match" }, { value: "low", label: "Low Match" }]}
                value={matchFilter}
              />
            </div>
            <div className="find-jobs-select-wrap">
              <span className="sr-only" id="find-jobs-sort-label">Sort jobs</span>
              <SelectDropdown
                ariaLabelledBy="find-jobs-sort-label"
                className="find-jobs-filter-dropdown"
                onChange={(value) => navigateToListing({ sort: parseSortOrder(value), page: 1 })}
                options={[{ value: "score", label: "Match Score" }, { value: "newest", label: "Newest" }, { value: "oldest", label: "Oldest" }]}
                value={sortOrder}
              />
            </div>
          </div>
        </div>

        <div className="find-jobs-table-scroll">
          <table className="find-jobs-table">
            <thead>
              <tr><th scope="col">Company</th><th scope="col">Role</th><th scope="col">Match score</th><th scope="col">Salary est.</th><th scope="col">Date found</th></tr>
            </thead>
            <tbody>
              {jobs.length > 0 ? jobs.map((job) => {
                const tone = scoreTone(job.match_score);
                return (
                  <tr key={job.id}>
                    <td><Link className="find-jobs-row-link" href={`/find-jobs/${encodeURIComponent(job.id)}`} aria-label={`View ${job.title} at ${job.company}`}><div className="find-jobs-company"><span className="find-jobs-company-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="4" width="14" height="17" rx="1.5" /><path d="M9 8h2m2 0h2M9 12h2m2 0h2M9 16h2m2 0h2M10 21v-3h4v3" /></svg></span><strong title={job.company}>{job.company}</strong></div></Link></td>
                    <td title={job.title}><Link className="find-jobs-row-link" href={`/find-jobs/${encodeURIComponent(job.id)}`}>{job.title}</Link></td>
                    <td><div className={`find-jobs-score ${tone}`}><progress className="find-jobs-score-progress" value={job.match_score ?? 0} max={100} aria-label="Match score" /><strong>{job.match_score === null ? "—" : `${job.match_score}%`}</strong></div></td>
                    <td>{job.salary ?? "Not listed"}</td>
                    <td className="find-jobs-date">{formatFoundAt(job.found_at)}</td>
                  </tr>
                );
              }) : (
                <tr><td className="find-jobs-empty" colSpan={5}>{isSearching ? "Searching Adzuna and scoring matches..." : "Search by job title and location to find your first matches."}</td></tr>
              )}
            </tbody>
          </table>
        </div>

        <footer className="find-jobs-pagination">
          <p>Showing <strong>{totalCount === 0 ? 0 : (currentPage - 1) * 20 + 1}</strong> to <strong>{Math.min(currentPage * 20, totalCount)}</strong> of <strong>{totalCount}</strong> results</p>
          <nav aria-label="Job results pages">
            {currentPage > 1 ? <Link href={createListingHref({ query: filterQuery, filter: matchFilter, sort: sortOrder, page: currentPage - 1 })}>Previous</Link> : <button type="button" disabled>Previous</button>}
            {getVisiblePages(currentPage, pageCount).map((page) => page === "ellipsis" ? (
              <span key={`ellipsis-${pageCount}-${currentPage}`} aria-hidden="true">…</span>
            ) : (
              <Link key={page} className={page === currentPage ? "is-current" : undefined} href={createListingHref({ query: filterQuery, filter: matchFilter, sort: sortOrder, page })} aria-current={page === currentPage ? "page" : undefined}>{page}</Link>
            ))}
            {currentPage < pageCount ? <Link href={createListingHref({ query: filterQuery, filter: matchFilter, sort: sortOrder, page: currentPage + 1 })}>Next</Link> : <button type="button" disabled>Next</button>}
          </nav>
        </footer>
      </section>
    </div>
  );
}
