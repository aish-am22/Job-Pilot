import { ProfileForm } from "@/components/profile/ProfileForm";
import { AuthenticatedNav } from "@/components/layout/AuthenticatedNav";
import { createSupabaseServer, requireSupabaseUser } from "@/lib/supabase-server";
import { parseProfileRecord } from "@/lib/profile";

export default async function ProfilePage() {
  const user = await requireSupabaseUser();
  const supabase = await createSupabaseServer();
  const metadataName = user.user_metadata.full_name;
  const alternateName = user.user_metadata.name;
  const fallbackName = typeof metadataName === "string"
    ? metadataName
    : typeof alternateName === "string"
      ? alternateName
      : "";
  const { data, error } = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle();

  if (error) console.error("[profile/page] Could not load the saved profile", error);

  const profile = parseProfileRecord(error ? null : data, user.email ?? "", fallbackName);
  const expectedResumePath = `resumes/${user.id}/resume.pdf`;
  const resumeHref = profile.resume_pdf_url === expectedResumePath ? "/api/resume/view" : null;

  return (
    <main className="authenticated-page profile-page">
      <AuthenticatedNav />
      <div className="authenticated-content profile-content">
        <ProfileForm initialProfile={profile} resumeHref={resumeHref} userId={user.id} />
      </div>
    </main>
  );
}
