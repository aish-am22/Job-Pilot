import Link from "next/link";
import { AuthenticatedNav } from "@/components/layout/AuthenticatedNav";
import { PostHogIdentify } from "@/components/analytics/PostHogIdentify";
import { requireSupabaseUser } from "@/lib/supabase-server";

export default async function DashboardPage() {
  const user = await requireSupabaseUser();

  return (
    <main className="authenticated-page">
      <PostHogIdentify userId={user.id} />
      <AuthenticatedNav />

      <div className="authenticated-content">
        <section className="page-intro" aria-labelledby="dashboard-heading">
          <p className="auth-eyebrow">JOB SEARCH OVERVIEW</p>
          <h1 id="dashboard-heading">Welcome to JobPilot</h1>
          <p>Your signed-in home for your profile, job matches, and company research.</p>
        </section>

        <section className="overview-card" aria-labelledby="getting-started-heading">
          <div className="overview-card-copy">
            <p className="card-eyebrow">GET STARTED</p>
            <h2 id="getting-started-heading">Build your job search profile</h2>
            <p>
              Add your experience and skills so JobPilot can help you focus on roles that fit.
            </p>
          </div>
          <Link className="button button-dark" href="/profile">Set up your profile</Link>
        </section>

        <section className="overview-card activity-card" aria-labelledby="activity-heading">
          <div className="section-heading-row">
            <div>
              <p className="card-eyebrow">YOUR WORKSPACE</p>
              <h2 id="activity-heading">Recent activity</h2>
            </div>
            <span className="coming-soon-badge">Coming soon</span>
          </div>
          <p className="empty-state-copy">
            Your searches and company research will show up here as you use JobPilot.
          </p>
        </section>
      </div>
    </main>
  );
}
