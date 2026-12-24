import Link from "next/link";
import { Brand } from "@/components/layout/Brand";
import { OAuthButtons } from "@/components/auth/OAuthButtons";
import { isSupabaseConfigured } from "@/lib/supabase-server";

type LoginPageProps = {
  searchParams: Promise<{ error?: string }>;
};

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const { error } = await searchParams;
  const configured = isSupabaseConfigured();

  const signInFailed = error === "auth_callback" || error === "session";

  return (
    <main className="auth-page">
      <header className="auth-header">
        <Brand />
        <Link className="auth-home-link" href="/">Back to home</Link>
      </header>
      <section className="auth-panel" aria-labelledby="login-title">
        <div className="auth-panel-mark" aria-hidden="true">JP</div>
        <p className="auth-eyebrow">WELCOME TO JOBPILOT</p>
        <h1 id="login-title">Your next move starts here.</h1>
        <p className="auth-description">
          Sign in to find better-fit roles and make your job search easier to manage.
        </p>
        {signInFailed && (
          <p className="auth-error" role="alert">
            We couldn’t complete sign-in. Please choose a provider and try again.
          </p>
        )}
        <OAuthButtons configured={configured} />
      </section>
      <p className="auth-footer">A clearer path to your next role.</p>
    </main>
  );
}
