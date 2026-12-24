import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseServer, isSupabaseConfigured } from "@/lib/supabase-server";
import { PostHog } from "posthog-node";

function getSafeNextPath(value: string | null): string {
  if (!value || !value.startsWith("/") || value.startsWith("//")) {
    return "/dashboard";
  }

  const safeUrl = new URL(value, "https://jobpilot.invalid");
  if (safeUrl.origin !== "https://jobpilot.invalid") {
    return "/dashboard";
  }

  return `${safeUrl.pathname}${safeUrl.search}${safeUrl.hash}`;
}

export async function GET(request: NextRequest) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get("code");
  const nextPath = getSafeNextPath(requestUrl.searchParams.get("next"));

  if (code && isSupabaseConfigured()) {
    const supabase = await createSupabaseServer();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);

    if (!error) {
      const projectToken = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN;
      const host = process.env.NEXT_PUBLIC_POSTHOG_HOST;
      if (projectToken && host && data.user) {
        const posthog = new PostHog(projectToken, {
          host,
          flushAt: 1,
          flushInterval: 0,
        });
        posthog.capture({
          distinctId: data.user.id,
          event: "sign_in_completed",
          properties: {
            userId: data.user.id,
            provider: typeof data.user.app_metadata.provider === "string"
              ? data.user.app_metadata.provider
              : "unknown",
          },
        });
        await posthog.shutdown();
      }
      return NextResponse.redirect(new URL(nextPath, requestUrl.origin));
    }

    console.error("[auth/callback] Could not exchange the authorization code", error);
  } else {
    console.error("[auth/callback] Callback was missing a code or Supabase configuration");
  }

  const loginUrl = new URL("/login", requestUrl.origin);
  loginUrl.searchParams.set("error", "auth_callback");
  return NextResponse.redirect(loginUrl);
}
