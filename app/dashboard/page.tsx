import { DashboardOverview } from "@/components/dashboard/DashboardOverview";
import { PostHogIdentify } from "@/components/analytics/PostHogIdentify";
import { AuthenticatedNav } from "@/components/layout/AuthenticatedNav";
import { getDashboardStats } from "@/lib/dashboard-stats";
import { getDashboardActivity } from "@/lib/dashboard-activity";
import { getDashboardAnalytics } from "@/lib/dashboard-analytics";
import { createSupabaseServer, requireSupabaseUser } from "@/lib/supabase-server";
import { getProfileCompletion, parseProfileRecord } from "@/lib/profile";

export default async function DashboardPage() {
  const user = await requireSupabaseUser();
  const supabase = await createSupabaseServer();
  const metadataName = user.user_metadata.full_name;
  const alternateName = user.user_metadata.name;
  const fallbackName = typeof metadataName === "string"
    ? metadataName
    : typeof alternateName === "string"
      ? alternateName
      : "";
  const [profileResult, stats, activities, analytics] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
    getDashboardStats(supabase, user.id),
    getDashboardActivity(supabase, user.id),
    getDashboardAnalytics(user.id),
  ]);
  const { data, error } = profileResult;

  if (error) console.error("[dashboard/page] Could not load the saved profile", error);

  const profile = parseProfileRecord(error ? null : data, user.email ?? "", fallbackName);
  const profileComplete = getProfileCompletion(profile).isComplete;

  return (
    <main className="authenticated-page dashboard-page">
      <PostHogIdentify userId={user.id} />
      <AuthenticatedNav showSignOut={false} />
      <DashboardOverview profileComplete={profileComplete} stats={stats} activities={activities} analytics={analytics} />
    </main>
  );
}
