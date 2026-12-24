"use client";

import { useState } from "react";
import posthog from "posthog-js";
import { createSupabaseBrowser } from "@/lib/supabase-client";

type Provider = "google" | "github";

type OAuthButtonsProps = {
  configured: boolean;
};

export function OAuthButtons({ configured }: OAuthButtonsProps) {
  const [pendingProvider, setPendingProvider] = useState<Provider | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function signIn(provider: Provider): Promise<void> {
    setErrorMessage(null);
    setPendingProvider(provider);
    posthog.capture("sign_in_started", { provider });

    try {
      const supabase = createSupabaseBrowser();
      const callbackUrl = new URL("/auth/callback", window.location.origin);
      callbackUrl.searchParams.set("next", "/dashboard");

      const { error } = await supabase.auth.signInWithOAuth({
        provider,
        options: { redirectTo: callbackUrl.toString() },
      });

      if (error) {
        console.error("[OAuthButtons] OAuth sign-in failed", error);
        posthog.capture("sign_in_failed", { provider, reason: "oauth_start_failed" });
        setErrorMessage("Sign-in could not start. Please try again.");
        setPendingProvider(null);
      }
    } catch (error) {
      console.error("[OAuthButtons] Supabase is unavailable", error);
      posthog.capture("sign_in_failed", { provider, reason: "supabase_unavailable" });
      setErrorMessage("Sign-in is temporarily unavailable. Please try again.");
      setPendingProvider(null);
    }
  }

  return (
    <div className="oauth-options">
      <button
        className="oauth-button"
        type="button"
        onClick={() => void signIn("google")}
        disabled={!configured || pendingProvider !== null}
      >
        <span className="oauth-icon oauth-icon-google" aria-hidden="true">G</span>
        {pendingProvider === "google" ? "Connecting to Google…" : "Continue with Google"}
      </button>
      <button
        className="oauth-button"
        type="button"
        onClick={() => void signIn("github")}
        disabled={!configured || pendingProvider !== null}
      >
        <svg className="oauth-github-icon" viewBox="0 0 24 24" aria-hidden="true">
          <path fill="currentColor" d="M12 .9a11.1 11.1 0 0 0-3.51 21.63c.56.1.76-.24.76-.54v-2.1c-3.1.67-3.76-1.32-3.76-1.32-.5-1.28-1.24-1.62-1.24-1.62-1.01-.69.08-.68.08-.68 1.12.08 1.7 1.15 1.7 1.15.99 1.7 2.6 1.21 3.23.93.1-.72.39-1.21.7-1.49-2.48-.28-5.09-1.24-5.09-5.52 0-1.22.44-2.21 1.15-2.99-.12-.28-.5-1.42.11-2.95 0 0 .94-.3 3.05 1.14a10.6 10.6 0 0 1 5.55 0c2.11-1.44 3.05-1.14 3.05-1.14.61 1.53.23 2.67.11 2.95.72.78 1.15 1.77 1.15 2.99 0 4.29-2.61 5.24-5.1 5.51.4.35.75 1.03.75 2.08v3.06c0 .3.2.65.77.54A11.1 11.1 0 0 0 12 .9Z" />
        </svg>
        {pendingProvider === "github" ? "Connecting to GitHub…" : "Continue with GitHub"}
      </button>
      {!configured && (
        <p className="auth-setup-note" role="status">
          Add the Supabase project URL and publishable key to <code>.env.local</code> to enable sign-in.
        </p>
      )}
      {errorMessage && <p className="auth-error" role="alert">{errorMessage}</p>}
    </div>
  );
}
