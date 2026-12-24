import { AuthenticatedNav } from "@/components/layout/AuthenticatedNav";
import { requireSupabaseUser } from "@/lib/supabase-server";

export default async function ProfilePage() {
  const user = await requireSupabaseUser();
  const provider = typeof user.app_metadata.provider === "string"
    ? user.app_metadata.provider
    : "Connected account";

  return (
    <main className="authenticated-page">
      <AuthenticatedNav />
      <div className="authenticated-content">
        <section className="page-intro" aria-labelledby="profile-heading">
          <p className="auth-eyebrow">YOUR JOB SEARCH</p>
          <h1 id="profile-heading">Profile</h1>
          <p>Keep the account details for your JobPilot workspace in one place.</p>
        </section>

        <section className="overview-card profile-card" aria-labelledby="account-heading">
          <div className="section-heading-row">
            <div>
              <p className="card-eyebrow">ACCOUNT</p>
              <h2 id="account-heading">Signed-in account</h2>
            </div>
            <span className="account-provider-badge">{provider}</span>
          </div>
          <dl className="account-details">
            <div>
              <dt>Email address</dt>
              <dd>{user.email ?? "No email address available"}</dd>
            </div>
            <div>
              <dt>Profile setup</dt>
              <dd>Not started</dd>
            </div>
          </dl>
        </section>

        <section className="profile-next-step" aria-labelledby="profile-next-heading">
          <div className="profile-next-mark" aria-hidden="true">JP</div>
          <div>
            <h2 id="profile-next-heading">Your career profile is next</h2>
            <p>
              Profile fields and resume management will be available here when profile setup is added.
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}
