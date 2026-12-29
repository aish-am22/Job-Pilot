"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseServer } from "@/lib/supabase-server";
import { getProfileCompletion } from "@/lib/profile";
import type {
  ExperienceLevel,
  ProfileActionState,
  ProfileFormValues,
  RemotePreference,
  WorkAuthorization,
  WorkExperience,
} from "@/types/profile";

const maxResumeBytes = 5 * 1024 * 1024;

function textValue(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function valuesFor(formData: FormData, key: string): string[] {
  const values = formData.getAll(key).filter((value): value is string => typeof value === "string");
  const unique = new Map<string, string>();

  for (const value of values) {
    const normalized = value.trim();
    if (normalized) unique.set(normalized.toLowerCase(), normalized);
  }

  return Array.from(unique.values());
}

function commaSeparatedValues(value: string): string[] {
  const unique = new Map<string, string>();

  for (const entry of value.split(",")) {
    const normalized = entry.trim();
    if (normalized) unique.set(normalized.toLowerCase(), normalized);
  }

  return Array.from(unique.values());
}

function isExperienceLevel(value: string): value is ExperienceLevel {
  return value === "junior" || value === "mid" || value === "senior" || value === "lead";
}

function isRemotePreference(value: string): value is RemotePreference {
  return value === "remote" || value === "onsite" || value === "hybrid" || value === "any";
}

function isWorkAuthorization(value: string): value is WorkAuthorization {
  return value === "citizen" || value === "permanent_resident" || value === "visa_required";
}

function getWorkExperience(formData: FormData): WorkExperience[] {
  const ids = new Set<string>();

  for (const key of formData.keys()) {
    const match = /^work_experience_(.+)_company$/.exec(key);
    if (match?.[1]) ids.add(match[1]);
  }

  return Array.from(ids).map((id) => ({
    id,
    company: textValue(formData, `work_experience_${id}_company`),
    title: textValue(formData, `work_experience_${id}_title`),
    start_date: textValue(formData, `work_experience_${id}_start`),
    end_date: textValue(formData, `work_experience_${id}_end`),
    currently_working: formData.get(`work_experience_${id}_current`) === "on",
    responsibilities: textValue(formData, `work_experience_${id}_responsibilities`),
  })).filter((role) => Boolean(
    role.company || role.title || role.start_date || role.end_date || role.currently_working || role.responsibilities,
  ));
}

function createActionState(
  status: ProfileActionState["status"],
  message: string,
  profile: ProfileFormValues,
  profileCompletedNow = false,
): ProfileActionState {
  return { status, message, completion: getProfileCompletion(profile), values: profile, profileCompletedNow };
}

export async function saveProfile(
  _previousState: ProfileActionState,
  formData: FormData,
): Promise<ProfileActionState> {
  let uploadedResume = false;

  try {
    const supabase = await createSupabaseServer();
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      console.error("[actions/profile] Could not verify the current user", authError);
      return createActionState("error", "Please sign in again before saving your profile.", emptyValues(formData, ""));
    }

    const fullName = textValue(formData, "full_name");
    const email = user.email ?? "";
    const phone = textValue(formData, "phone");
    const location = textValue(formData, "location");
    const currentTitle = textValue(formData, "current_title");
    const experienceLevelValue = textValue(formData, "experience_level");
    const yearsValue = textValue(formData, "years_experience");
    const yearsExperience = yearsValue ? Number(yearsValue) : null;
    const workAuthorizationValue = textValue(formData, "work_authorization");
    const remotePreferenceValue = textValue(formData, "remote_preference");

    if (yearsExperience !== null && (!Number.isInteger(yearsExperience) || yearsExperience < 0)) {
      const profile = { ...emptyValues(formData, email), years_experience: null };
      return createActionState("error", "Enter a whole number of years greater than or equal to zero.", profile);
    }

    if (experienceLevelValue && !isExperienceLevel(experienceLevelValue)) {
      return createActionState("error", "Choose a valid experience level.", emptyValues(formData, email));
    }
    if (workAuthorizationValue && !isWorkAuthorization(workAuthorizationValue)) {
      return createActionState("error", "Choose a valid work authorization option.", emptyValues(formData, email));
    }
    if (remotePreferenceValue && !isRemotePreference(remotePreferenceValue)) {
      return createActionState("error", "Choose a valid remote preference.", emptyValues(formData, email));
    }

    const profileValues: ProfileFormValues = {
      ...emptyValues(formData, email),
      full_name: fullName,
      email,
      phone,
      location,
      current_title: currentTitle,
      experience_level: experienceLevelValue ? experienceLevelValue : "",
      years_experience: yearsExperience,
      work_authorization: workAuthorizationValue ? workAuthorizationValue : "",
      remote_preference: remotePreferenceValue ? remotePreferenceValue : "",
    };
    const completion = getProfileCompletion(profileValues);
    const resumeEntry = formData.get("resume");
    const resumeFile = resumeEntry instanceof File && resumeEntry.size > 0 ? resumeEntry : null;

    const { data: existingProfile, error: profileReadError } = await supabase
      .from("profiles")
      .select("resume_pdf_url, is_complete")
      .eq("id", user.id)
      .maybeSingle();

    if (profileReadError) {
      console.error("[actions/profile] Could not load the current profile", profileReadError);
      return createActionState("error", "Your profile could not be saved. Please try again.", profileValues);
    }

    let resumePath = typeof existingProfile?.resume_pdf_url === "string" ? existingProfile.resume_pdf_url : null;

    if (resumeFile) {
      const fileNameIsPdf = resumeFile.name.toLowerCase().endsWith(".pdf");
      if (resumeFile.size > maxResumeBytes || !fileNameIsPdf) {
        return createActionState("error", "Choose a PDF resume no larger than 5 MB.", profileValues);
      }

      const fileBytes = new Uint8Array(await resumeFile.arrayBuffer());
      const signature = new TextDecoder().decode(fileBytes.slice(0, 5));
      if (signature !== "%PDF-") {
        return createActionState("error", "That file does not appear to be a valid PDF. Choose another resume.", profileValues);
      }

      resumePath = `resumes/${user.id}/resume.pdf`;
      const { error: uploadError } = await supabase.storage
        .from("resumes")
        .upload(resumePath, fileBytes, { contentType: "application/pdf", upsert: true });

      if (uploadError) {
        console.error("[actions/profile] Could not upload the resume", uploadError);
        return createActionState("error", "Your resume could not be uploaded. Please try again.", profileValues);
      }
      uploadedResume = true;
    }

    const { error: saveError } = await supabase.from("profiles").upsert({
      id: user.id,
      full_name: fullName || null,
      email,
      phone: phone || null,
      location: location || null,
      current_title: currentTitle || null,
      experience_level: profileValues.experience_level || null,
      years_experience: yearsExperience,
      skills: profileValues.skills,
      industries: profileValues.industries,
      work_experience: profileValues.work_experience.map(({ id: _id, ...role }) => role),
      education: profileValues.education,
      job_titles_seeking: profileValues.job_titles_seeking,
      remote_preference: profileValues.remote_preference || null,
      preferred_locations: profileValues.preferred_locations,
      salary_expectation: profileValues.salary_expectation || null,
      linkedin_url: profileValues.linkedin_url || null,
      portfolio_url: profileValues.portfolio_url || null,
      work_authorization: profileValues.work_authorization || null,
      resume_pdf_url: resumePath,
      is_complete: completion.isComplete,
      updated_at: new Date().toISOString(),
    }, { onConflict: "id" });

    if (saveError) {
      console.error("[actions/profile] Could not save the profile", saveError);
      const message = uploadedResume
        ? "Your resume uploaded, but the profile details could not be saved. Please save again."
        : "Your profile could not be saved. Please try again.";
      return createActionState("error", message, profileValues);
    }

    revalidatePath("/profile");
    return createActionState(
      "success",
      "Profile saved successfully.",
      { ...profileValues, resume_pdf_url: resumePath },
      existingProfile?.is_complete !== true && completion.isComplete,
    );
  } catch (error) {
    console.error("[actions/profile] Could not save the profile", error);
    const emptyProfile = emptyValues(formData, "");
    const message = uploadedResume
      ? "Your resume uploaded, but the profile details could not be saved. Please save again."
      : "Your profile could not be saved. Please try again.";
    return createActionState("error", message, emptyProfile);
  }
}

export type ResumeActionResult = {
  status: "success" | "error";
  message: string;
  resumeHref: string | null;
};

export async function uploadResume(formData: FormData): Promise<ResumeActionResult> {
  try {
    const supabase = await createSupabaseServer();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) return { status: "error", message: "Please sign in again before uploading a resume.", resumeHref: null };

    const file = formData.get("resume");
    if (!(file instanceof File) || file.size === 0) {
      return { status: "error", message: "Choose a PDF resume to upload.", resumeHref: null };
    }
    if (file.size > maxResumeBytes || !file.name.toLowerCase().endsWith(".pdf")) {
      return { status: "error", message: "Choose a PDF resume no larger than 5 MB.", resumeHref: null };
    }
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (new TextDecoder().decode(bytes.slice(0, 5)) !== "%PDF-") {
      return { status: "error", message: "That file does not appear to be a valid PDF.", resumeHref: null };
    }

    const resumePath = `resumes/${user.id}/resume.pdf`;
    const { error: uploadError } = await supabase.storage.from("resumes").upload(resumePath, bytes, {
      contentType: "application/pdf",
      upsert: true,
    });
    if (uploadError) {
      console.error("[actions/profile] Could not upload the resume", uploadError);
      return { status: "error", message: "Your resume could not be uploaded. Please try again.", resumeHref: null };
    }

    const { error: profileError } = await supabase.from("profiles").upsert({
      id: user.id,
      email: user.email ?? "",
      resume_pdf_url: resumePath,
      updated_at: new Date().toISOString(),
    }, { onConflict: "id" });
    if (profileError) {
      console.error("[actions/profile] Could not save the uploaded resume path", profileError);
      return { status: "error", message: "The resume uploaded, but its profile link could not be saved. Please try again.", resumeHref: null };
    }

    revalidatePath("/profile");
    return { status: "success", message: "Resume uploaded and saved.", resumeHref: "/api/resume/view" };
  } catch (error) {
    console.error("[actions/profile] Could not upload the resume", error);
    return { status: "error", message: "Your resume could not be uploaded. Please try again.", resumeHref: null };
  }
}

export async function removeResume(): Promise<ResumeActionResult> {
  try {
    const supabase = await createSupabaseServer();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) return { status: "error", message: "Please sign in again before removing your resume.", resumeHref: null };

    const resumePath = `resumes/${user.id}/resume.pdf`;
    const { error: removeError } = await supabase.storage.from("resumes").remove([resumePath]);
    if (removeError) {
      console.error("[actions/profile] Could not remove the resume file", removeError);
      return { status: "error", message: "Your resume could not be removed. Please try again.", resumeHref: null };
    }

    const { error: profileError } = await supabase.from("profiles").update({
      resume_pdf_url: null,
      updated_at: new Date().toISOString(),
    }).eq("id", user.id);
    if (profileError) {
      console.error("[actions/profile] Could not clear the saved resume path", profileError);
      return { status: "error", message: "The resume file was removed, but its profile link could not be cleared. Refresh and try again.", resumeHref: null };
    }

    revalidatePath("/profile");
    return { status: "success", message: "Resume removed.", resumeHref: null };
  } catch (error) {
    console.error("[actions/profile] Could not remove the resume", error);
    return { status: "error", message: "Your resume could not be removed. Please try again.", resumeHref: null };
  }
}

function emptyValues(formData: FormData, email: string): ProfileFormValues {
  const yearsValue = textValue(formData, "years_experience");
  const yearsExperience = yearsValue && Number.isInteger(Number(yearsValue)) && Number(yearsValue) >= 0
    ? Number(yearsValue)
    : null;
  const experienceLevel = textValue(formData, "experience_level");
  const remotePreference = textValue(formData, "remote_preference");
  const workAuthorization = textValue(formData, "work_authorization");
  const education = {
    degree: textValue(formData, "education_degree"),
    field_of_study: textValue(formData, "education_field"),
    institution: textValue(formData, "education_institution"),
    graduation_year: textValue(formData, "education_year"),
  };
  const roles = getWorkExperience(formData);

  return {
    full_name: textValue(formData, "full_name"),
    email,
    phone: textValue(formData, "phone"),
    location: textValue(formData, "location"),
    linkedin_url: textValue(formData, "linkedin_url"),
    portfolio_url: textValue(formData, "portfolio_url"),
    work_authorization: isWorkAuthorization(workAuthorization) ? workAuthorization : "",
    current_title: textValue(formData, "current_title"),
    experience_level: isExperienceLevel(experienceLevel) ? experienceLevel : "",
    years_experience: yearsExperience,
    skills: valuesFor(formData, "skills"),
    industries: valuesFor(formData, "industries"),
    work_experience: roles,
    education,
    job_titles_seeking: commaSeparatedValues(textValue(formData, "job_titles_seeking")),
    remote_preference: isRemotePreference(remotePreference) ? remotePreference : "",
    salary_expectation: textValue(formData, "salary_expectation"),
    preferred_locations: commaSeparatedValues(textValue(formData, "preferred_locations")),
    resume_pdf_url: null,
  };
}
