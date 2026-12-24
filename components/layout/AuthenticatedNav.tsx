"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import posthog from "posthog-js";
import { Brand } from "@/components/layout/Brand";
import { createSupabaseBrowser } from "@/lib/supabase-client";

export function AuthenticatedNav() {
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
        <Link href="/dashboard" aria-current={pathname === "/dashboard" ? "page" : undefined}>
          Dashboard
        </Link>
        <Link href="/profile" aria-current={pathname === "/profile" ? "page" : undefined}>
          Profile
        </Link>
        <button
          className="sign-out-button"
          type="button"
          onClick={() => void signOut()}
          disabled={isSigningOut}
        >
          {isSigningOut ? "Signing out…" : "Sign out"}
        </button>
      </nav>
      {errorMessage && <p className="sign-out-error" role="alert">{errorMessage}</p>}
    </header>
  );
}
