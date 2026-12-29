import { createSupabaseServer } from "@/lib/supabase-server";

export const runtime = "nodejs";

export async function GET(): Promise<Response> {
  try {
    const supabase = await createSupabaseServer();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return Response.json({ error: "Please sign in again before viewing your resume." }, { status: 401 });
    }

    const expectedPath = `resumes/${user.id}/resume.pdf`;
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("resume_pdf_url")
      .eq("id", user.id)
      .maybeSingle();
    if (profileError) {
      console.error("[resume/view] Could not load the saved resume path", profileError);
      return Response.json({ error: "Your resume could not be opened. Please try again." }, { status: 500 });
    }
    if (profile?.resume_pdf_url !== expectedPath) {
      return Response.json({ error: "No saved resume was found." }, { status: 404 });
    }

    const { data: resume, error: downloadError } = await supabase.storage.from("resumes").download(expectedPath);
    if (downloadError || !resume) {
      console.error("[resume/view] Could not download the saved resume", downloadError);
      return Response.json({ error: "Your resume could not be opened. Please try again." }, { status: 502 });
    }
    if (resume.size === 0) return Response.json({ error: "The saved resume file is empty." }, { status: 502 });
    if (resume.size > 5 * 1024 * 1024) return Response.json({ error: "The saved resume file exceeds 5 MB." }, { status: 502 });

    const bytes = await resume.arrayBuffer();
    const signature = new TextDecoder().decode(new Uint8Array(bytes).slice(0, 5));
    if (signature !== "%PDF-") {
      return Response.json({ error: "The saved resume file is not a valid PDF." }, { status: 502 });
    }

    return new Response(bytes, {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": 'inline; filename="resume.pdf"',
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error("[resume/view] Unexpected error while opening the resume", error);
    return Response.json({ error: "Your resume could not be opened. Please try again." }, { status: 500 });
  }
}
