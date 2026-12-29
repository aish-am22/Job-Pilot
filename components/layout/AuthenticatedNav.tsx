"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import posthog from "posthog-js";
import { Brand } from "@/components/layout/Brand";
import { createSupabaseBrowser } from "@/lib/supabase-client";

type AuthenticatedNavProps = {
  showSignOut?: boolean;
};

export function AuthenticatedNav({ showSignOut = true }: AuthenticatedNavProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function signOut(): Promise<void> {
    setIsSigningOut(true);
    setErrorMessage(null);

    try {
      const supabase = createSupabaseBrowser();
      const { error } = await supabase.auth.signOut();

      if (error) {
        setErrorMessage("Sign out could not finish. Please try again.");
        setIsSigningOut(false);
        return;
      }

      posthog.reset();
      router.replace("/login");
      router.refresh();
    } catch {
      setErrorMessage("Sign out could not finish. Please try again.");
      setIsSigningOut(false);
    }
  }

  return (
    <header className="authenticated-header">
      <Brand />
      <nav className="authenticated-nav" aria-label="Main navigation">
        <Link className="authenticated-nav-link" href="/dashboard" aria-current={pathname === "/dashboard" ? "page" : undefined}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="6" height="6" rx="1" /><rect x="14" y="4" width="6" height="6" rx="1" /><rect x="4" y="14" width="6" height="6" rx="1" /><rect x="14" y="14" width="6" height="6" rx="1" /></svg>
          Dashboard
        </Link>
        <Link className="authenticated-nav-link" href="/find-jobs" aria-current={pathname.startsWith("/find-jobs") ? "page" : undefined}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.3" /><path d="m16 16 4 4" /></svg>
          Find Jobs
        </Link>
        <Link className="authenticated-nav-link" href="/profile" aria-current={pathname === "/profile" ? "page" : undefined}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="3.2" /><path d="M5.5 20v-1.2a6.5 6.5 0 0 1 13 0V20" /></svg>
          Profile
        </Link>
        {showSignOut && (
          <button
            className="sign-out-button"
            type="button"
            onClick={() => void signOut()}
            disabled={isSigningOut}
          >
            {isSigningOut ? "Signing out…" : "Sign out"}
          </button>
        )}
      </nav>
      {errorMessage && <p className="sign-out-error" role="alert">{errorMessage}</p>}
    </header>
  );
}
