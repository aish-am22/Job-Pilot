import Link from "next/link";
import type { DashboardStats } from "@/lib/dashboard-stats";
import type { DashboardActivity } from "@/lib/dashboard-activity";
import type { DashboardAnalytics } from "@/lib/dashboard-analytics";
import {
  CompanyResearchChart,
  JobsFoundChart,
  MatchScoreDistributionChart,
} from "@/components/dashboard/DashboardAnalyticsCharts";

type DashboardOverviewProps = {
  profileComplete: boolean;
  stats: DashboardStats | null;
  activities: DashboardActivity[] | null;
  analytics: DashboardAnalytics;
};

function formatCount(value: number): string {
  return new Intl.NumberFormat("en").format(value);
}

function formatRelativeTime(value: string): string {
  const elapsedSeconds = Math.max(0, Math.floor((Date.now() - Date.parse(value)) / 1000));
  if (elapsedSeconds < 60) return "Just now";
  if (elapsedSeconds < 3600) {
    const minutes = Math.floor(elapsedSeconds / 60);
    return `${minutes} min${minutes === 1 ? "" : "s"} ago`;
  }
  if (elapsedSeconds < 86400) {
    const hours = Math.floor(elapsedSeconds / 3600);
    return `${hours} hr${hours === 1 ? "" : "s"} ago`;
  }
  if (elapsedSeconds < 604800) {
    const days = Math.floor(elapsedSeconds / 86400);
    return `${days} day${days === 1 ? "" : "s"} ago`;
  }
  return new Intl.DateTimeFormat("en", { month: "short", day: "numeric" }).format(new Date(value));
}

export function DashboardOverview({ profileComplete, stats, activities, analytics }: DashboardOverviewProps) {
  const statCards = [
    {
      label: "Total Jobs Found",
      value: stats ? formatCount(stats.totalJobs) : "—",
      trend: stats?.jobsTrend ?? null,
      detail: stats ? "vs last week" : "Data unavailable",
    },
    {
      label: "Avg. Match Rate",
      value: stats?.averageMatchRate === null || !stats ? "—" : `${stats.averageMatchRate}%`,
      trend: stats?.matchRateTrend ?? null,
      detail: !stats ? "Data unavailable" : stats.averageMatchRate === null ? "No scored jobs yet" : "vs last week",
    },
    {
      label: "Companies Researched",
      value: stats ? formatCount(stats.companiesResearched) : "—",
      trend: null,
      detail: stats ? "Total researched" : "Data unavailable",
    },
    {
      label: "Jobs This Week",
      value: stats ? formatCount(stats.jobsThisWeek) : "—",
      trend: null,
      detail: stats ? "New this week" : "Data unavailable",
    },
  ];

  return (
    <div className="dashboard-content">
      {!profileComplete && (
        <section className="dashboard-profile-banner" aria-labelledby="dashboard-profile-banner-title">
          <div>
            <p className="dashboard-profile-eyebrow">GET MORE RELEVANT MATCHES</p>
            <h1 id="dashboard-profile-banner-title">Complete your profile</h1>
            <p>Add your skills and experience so JobPilot can find roles that fit you.</p>
          </div>
          <Link href="/profile">Complete profile</Link>
        </section>
      )}

      <section className="dashboard-stats-grid" aria-label="Job search overview">
        {statCards.map((stat) => (
          <article className="dashboard-stat-card" key={stat.label}>
            <h2>{stat.label}</h2>
            <strong className="dashboard-stat-value">{stat.value}</strong>
            <p className="dashboard-stat-detail">
              {stat.trend && <span className={`dashboard-stat-trend is-${stat.trend.tone}`}>{stat.trend.label}</span>}
              <span>{stat.detail}</span>
            </p>
          </article>
        ))}
      </section>

      <section className="dashboard-overview-grid" aria-label="Recent activity and company research">
        <article className="dashboard-card dashboard-recent-card" aria-labelledby="dashboard-activity-title">
          <header className="dashboard-card-heading">
            <h2 id="dashboard-activity-title">Recent Activity</h2>
          </header>
          {activities === null ? (
            <p className="dashboard-activity-empty" role="status">Recent activity could not be loaded. Refresh to try again.</p>
          ) : activities.length === 0 ? (
            <p className="dashboard-activity-empty">Your searches and company research will appear here.</p>
          ) : (
            <ol className="dashboard-activity-list">
              {activities.map((activity) => (
                <li className="dashboard-activity-item" key={activity.id}>
                  <span className={`dashboard-activity-dot is-${activity.tone}`} aria-hidden="true" />
                  <div>
                    <p>{activity.title}</p>
                    <time dateTime={activity.occurredAt}>{formatRelativeTime(activity.occurredAt)}</time>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </article>

        <article className="dashboard-card dashboard-chart-card" aria-labelledby="dashboard-research-title">
          <header className="dashboard-card-heading">
            <h2 id="dashboard-research-title">Company Research Activity</h2>
            <span>Last 7 days</span>
          </header>
          <CompanyResearchChart state={analytics.companyResearch} />
        </article>
      </section>

      <section className="dashboard-analytics-grid" aria-label="Job search analytics">
        <article className="dashboard-card dashboard-chart-card dashboard-jobs-chart-card" aria-labelledby="dashboard-jobs-title">
          <header className="dashboard-card-heading">
            <h2 id="dashboard-jobs-title">Jobs Found Over Time</h2>
            <span>Last 30 days</span>
          </header>
          <JobsFoundChart state={analytics.jobsFound} />
        </article>

        <article className="dashboard-card dashboard-chart-card dashboard-distribution-card" aria-labelledby="dashboard-match-title">
          <header className="dashboard-card-heading">
            <h2 id="dashboard-match-title">Match Score Distribution</h2>
            <span>Last 30 days</span>
          </header>
          <MatchScoreDistributionChart state={analytics.matchDistribution} />
        </article>
      </section>
    </div>
  );
}
