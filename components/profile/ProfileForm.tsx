"use client";

import { startTransition, useActionState, useEffect, useRef, useState, useTransition } from "react";
import type { FormEvent, MouseEvent } from "react";
import posthog from "posthog-js";
import { SelectDropdown } from "@/components/ui/SelectDropdown";
import { MonthPicker } from "@/components/ui/MonthPicker";
import { removeResume as removeResumeAction, saveProfile, uploadResume } from "@/actions/profile";
import { getProfileCompletion, createBlankWorkExperience } from "@/lib/profile";
import type { ProfileActionState, ProfileFormValues, ResumeProfileExtraction, WorkExperience } from "@/types/profile";

type ProfileFormProps = {
  initialProfile: ProfileFormValues;
  resumeHref: string | null;
  userId: string;
};

type TextFieldProps = {
  label: string;
  name: string;
  placeholder?: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  disabled?: boolean;
  wide?: boolean;
};

function TextField({ label, name, placeholder, value, onChange, type = "text", disabled = false, wide = false }: TextFieldProps) {
  return (
    <label className={`profile-field${wide ? " profile-wide-field" : ""}`}>
      <span>{label}</span>
      <input
        className="profile-input"
        name={name}
        type={type}
        placeholder={placeholder}
        value={value}
        onChange={(event) => onChange(event.currentTarget.value)}
        disabled={disabled}
      />
    </label>
  );
}

type SelectFieldProps = {
  label: string;
  name: string;
  options: Array<{ label: string; value: string }>;
  value: string;
  onChange: (value: string) => void;
};

function SelectField({ label, name, options, value, onChange }: SelectFieldProps) {
  const id = `profile-select-${name}`;
  const labelId = `${id}-label`;
  return (
    <div className="profile-field">
      <label id={labelId} htmlFor={id}>{label}</label>
      <SelectDropdown
        ariaLabelledBy={labelId}
        className="profile-select-dropdown"
        id={id}
        name={name}
        onChange={onChange}
        options={[{ label: "Select an option", value: "" }, ...options]}
        value={value}
      />
    </div>
  );
}

type MonthFieldProps = {
  label: string;
  name: string;
  value: string;
  onChange: (value: string) => void;
};

function MonthField({ label, name, value, onChange }: MonthFieldProps) {
  const id = `profile-month-${name}`;
  const labelId = `${id}-label`;
  return (
    <div className="profile-field">
      <label id={labelId} htmlFor={id}>{label}</label>
      <MonthPicker ariaLabelledBy={labelId} id={id} name={name} onChange={onChange} value={value} />
    </div>
  );
}

function UploadIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 16V4m0 0L7.5 8.5M12 4l4.5 4.5M5 15v3.5A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5V15" />
    </svg>
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

function isResumeProfileExtraction(value: unknown): value is ResumeProfileExtraction {
  if (!isRecord(value)) return false;
  const education = value.education;
  if (!isRecord(education) || !Array.isArray(value.work_experience)) return false;
  const stringFields = [
    "full_name", "phone", "location", "linkedin_url", "portfolio_url", "work_authorization",
    "current_title", "experience_level", "salary_expectation", "remote_preference",
  ];
  if (!stringFields.every((field) => typeof value[field] === "string")) return false;
  if (!isStringArray(value.skills) || !isStringArray(value.industries) || !isStringArray(value.job_titles_seeking) || !isStringArray(value.preferred_locations)) return false;
  if (value.years_experience !== null && (typeof value.years_experience !== "number" || !Number.isInteger(value.years_experience))) return false;
  const educationFields = ["degree", "field_of_study", "institution", "graduation_year"];
  if (!educationFields.every((field) => typeof education[field] === "string")) return false;

  return value.work_experience.length <= 3 && value.work_experience.every((role) =>
    isRecord(role) &&
    ["company", "title", "start_date", "end_date", "responsibilities"].every((field) => typeof role[field] === "string") &&
    typeof role.currently_working === "boolean"
  );
}

export function ProfileForm({ initialProfile, resumeHref, userId }: ProfileFormProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const profileCompletedEventSent = useRef(false);
  const nextRoleId = useRef(initialProfile.work_experience.length + 1);
  const initialActionState: ProfileActionState = {
    status: "idle",
    message: "",
    completion: getProfileCompletion(initialProfile),
    values: initialProfile,
    profileCompletedNow: false,
  };
  const [actionState, formAction, isPending] = useActionState(saveProfile, initialActionState);
  const [values, setValues] = useState(initialProfile);
  const [savedValues, setSavedValues] = useState(initialProfile);
  const [skillDraft, setSkillDraft] = useState("");
  const [industryDraft, setIndustryDraft] = useState("");
  const [resumeName, setResumeName] = useState(initialProfile.resume_pdf_url ? "Current resume.pdf" : "");
  const [hasSavedResume, setHasSavedResume] = useState(Boolean(initialProfile.resume_pdf_url));
  const [currentResumeHref, setCurrentResumeHref] = useState(resumeHref);
  const [resumeMessage, setResumeMessage] = useState("");
  const [resumePending, startResumeTransition] = useTransition();
  const [extractPending, setExtractPending] = useState(false);
  const [generatePending, setGeneratePending] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const completion = getProfileCompletion(values);
  const hasUnsavedChanges = JSON.stringify(values) !== JSON.stringify(savedValues);

  useEffect(() => {
    if (actionState.status !== "idle") {
      setValues(actionState.values);
      if (actionState.status === "success") {
        setSavedValues(actionState.values);
        setResumeName(actionState.values.resume_pdf_url ? "Current resume.pdf" : "");
        if (actionState.profileCompletedNow && !profileCompletedEventSent.current) {
          posthog.capture("profile_completed", { userId });
          profileCompletedEventSent.current = true;
        }
      }
    }
  }, [actionState, userId]);

  function updateField<Key extends keyof ProfileFormValues>(field: Key, value: ProfileFormValues[Key]): void {
    setValues((current) => ({ ...current, [field]: value }));
  }

  function updateEducation(field: keyof ProfileFormValues["education"], value: string): void {
    setValues((current) => ({ ...current, education: { ...current.education, [field]: value } }));
  }

  function addTag(value: string, items: string[], setter: (next: string[]) => void, clear: () => void): void {
    const tag = value.trim();
    if (!tag || items.some((item) => item.toLowerCase() === tag.toLowerCase())) return;
    setter([...items, tag]);
    clear();
  }

  function updateRole(id: string, field: keyof WorkExperience, value: string | boolean): void {
    updateField("work_experience", values.work_experience.map((role) => role.id === id ? { ...role, [field]: value } : role));
  }

  function splitList(value: string): string[] {
    return value.split(",").map((item) => item.trim()).filter(Boolean);
  }

  function acceptFile(file: File | undefined): void {
    if (!file) return;
    if ((file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf")) && file.size <= 5 * 1024 * 1024) {
      setResumeName(file.name);
      setResumeMessage("Uploading resume…");
      const formData = new FormData();
      formData.set("resume", file);
      startResumeTransition(async () => {
        const result = await uploadResume(formData);
        setResumeMessage(result.message);
        if (result.status === "success") {
          setHasSavedResume(true);
          setCurrentResumeHref(result.resumeHref);
          setResumeName(file.name);
        } else {
          setResumeName(hasSavedResume ? "Current resume.pdf" : "");
        }
      });
      return;
    }
    setResumeName("Please select a PDF under 5MB");
    setResumeMessage("Choose a PDF resume no larger than 5 MB.");
  }

  function submitProfile(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    formData.delete("resume");
    startTransition(() => formAction(formData));
  }

  function removeResume(event: MouseEvent<HTMLButtonElement>): void {
    event.stopPropagation();
    setResumeMessage("Removing resume…");
    startResumeTransition(async () => {
      const result = await removeResumeAction();
      setResumeMessage(result.message);
      if (result.status === "success") {
        setHasSavedResume(false);
        setCurrentResumeHref(null);
        setResumeName("");
      }
    });
  }

  async function extractResume(): Promise<void> {
    setExtractPending(true);
    setResumeMessage("Extracting profile details from your resume…");
    try {
      const response = await fetch("/api/resume/extract", { method: "POST" });
      const payload: unknown = await response.json();
      if (!isRecord(payload) || payload.success !== true) {
        const message = isRecord(payload) && typeof payload.error === "string"
          ? payload.error
          : "Resume extraction failed. Please try again.";
        setResumeMessage(message);
        return;
      }
      const extractedProfile = payload.data;
      if (!isResumeProfileExtraction(extractedProfile)) {
        setResumeMessage("We couldn't read the extracted profile details. Please try again.");
        return;
      }

      const extractedWorkExperience = extractedProfile.work_experience.map((role, index) => ({
        ...role,
        id: `extracted-${index + 1}`,
      }));
      nextRoleId.current = extractedWorkExperience.length + 1;
      setValues((current) => ({
        ...current,
        ...extractedProfile,
        email: current.email,
        resume_pdf_url: current.resume_pdf_url,
        work_experience: extractedWorkExperience,
      }));
      setResumeMessage("Profile fields filled. Review the details and save your profile when ready.");
    } catch (error) {
      console.error("[ProfileForm] Could not extract profile details", error);
      setResumeMessage("Resume extraction failed. Please try again.");
    } finally {
      setExtractPending(false);
    }
  }

  async function generateResume(): Promise<void> {
    if (hasUnsavedChanges) {
      setResumeMessage("Save your profile before generating a resume.");
      return;
    }

    const previewWindow = window.open("about:blank", "_blank");
    if (!previewWindow) {
      setResumeMessage("Allow pop-ups to open the generated resume PDF.");
      return;
    }
    previewWindow.opener = null;
    previewWindow.document.title = "Generating resume PDF";
    previewWindow.document.body.textContent = "Generating your resume PDF…";

    setGeneratePending(true);
    setResumeMessage("Generating your resume…");
    try {
      const response = await fetch("/api/resume/generate", { method: "POST" });
      if (!response.ok) {
        let message = "Resume generation failed. Please try again.";
        try {
          const payload: unknown = await response.json();
          if (isRecord(payload) && typeof payload.error === "string") message = payload.error;
        } catch {
          // Keep the generic message when the route did not return JSON.
        }
        previewWindow.close();
        setResumeMessage(message);
        return;
      }

      const pdf = await response.blob();
      if (pdf.size === 0 || (pdf.type && !pdf.type.includes("application/pdf"))) {
        previewWindow.close();
        setResumeMessage("The generated file was not a valid PDF. Please try again.");
        return;
      }
      const previewUrl = URL.createObjectURL(pdf);
      previewWindow.location.replace(previewUrl);
      window.setTimeout(() => URL.revokeObjectURL(previewUrl), 60_000);
      setResumeMessage("Generated resume opened in a new tab.");
    } catch (error) {
      console.error("[ProfileForm] Could not generate a resume", error);
      previewWindow.close();
      setResumeMessage("Resume generation failed. Please try again.");
    } finally {
      setGeneratePending(false);
    }
  }

  return (
    <form className="profile-layout" action={formAction} onSubmit={submitProfile}>
      <section className={`profile-attention${completion.isComplete ? " profile-attention-complete" : ""}`} aria-labelledby="attention-heading">
        <div className="profile-attention-copy">
          <div className="profile-attention-title">
            <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 7.5v5M12 16.5h.01" /></svg>
            <h1 id="attention-heading">{completion.isComplete ? "Your profile is complete" : "Profile needs attention"}</h1>
          </div>
          <p>{completion.isComplete ? "Your profile is ready for tailored job matches and quality resumes." : "Complete the missing fields to improve your chance of getting"}<br className="profile-desktop-break" />{completion.isComplete ? "" : " tailored matches and generating quality resumes."}</p>
          <div className="profile-missing-fields" aria-label="Missing fields">
            {completion.missingFields.length > 0
              ? completion.missingFields.map((field) => <span key={field}>{field}</span>)
              : <span>All required fields complete</span>}
          </div>
        </div>
        <div className="completion-ring" role="img" aria-label={`Profile ${completion.percentage} percent complete`}>
          <svg viewBox="0 0 120 120" aria-hidden="true">
            <circle className="completion-track" cx="60" cy="60" r="51" />
            <circle className="completion-progress" cx="60" cy="60" r="51" strokeDashoffset={320.44 * (1 - completion.percentage / 100)} />
          </svg>
          <span>{completion.percentage}%</span>
        </div>
      </section>

      <section className="profile-card profile-resume-card" aria-labelledby="resume-heading">
        <div className="profile-card-heading">
          <h2 id="resume-heading">Resume</h2>
          <p>Upload a resume to fill your profile, or generate a clean one-page resume from your saved profile.</p>
        </div>
        <div
          className={`resume-dropzone${isDragging ? " is-dragging" : ""}`}
          onClick={() => { if (!generatePending) fileInputRef.current?.click(); }}
          onDragOver={(event) => { event.preventDefault(); setIsDragging(true); }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(event) => { event.preventDefault(); setIsDragging(false); if (!generatePending) acceptFile(event.dataTransfer.files.item(0) ?? undefined); }}
        >
          <input
            ref={fileInputRef}
            className="profile-file-input"
            name="resume"
            type="file"
            accept="application/pdf,.pdf"
            onChange={(event) => {
              acceptFile(event.currentTarget.files?.item(0) ?? undefined);
              event.currentTarget.value = "";
            }}
          />
          <span className="resume-upload-icon"><UploadIcon /></span>
          <strong>{resumePending ? "Working on your resume…" : resumeName || "Click to upload or drag and drop"}</strong>
          <span className="resume-file-help">PDF formatting only. Maximum file size 5MB.</span>
          {hasSavedResume && currentResumeHref && <a className="current-resume-link" href={currentResumeHref} target="_blank" rel="noreferrer" onClick={(event) => event.stopPropagation()}>View current resume</a>}
          {hasSavedResume && <button className="profile-button profile-button-secondary" type="button" disabled={resumePending || extractPending || generatePending} onClick={removeResume}>Remove resume</button>}
          {resumeMessage && <span className="resume-file-help" role="status">{resumeMessage}</span>}
        </div>
        <div className="resume-generate-row">
          <p>Generate a polished resume using your saved profile details.</p>
          {hasSavedResume && <button className="profile-button profile-button-secondary" type="button" disabled={extractPending || resumePending || generatePending || isPending} onClick={() => { void extractResume(); }}>{extractPending ? "Extracting…" : "Extract from Resume"}</button>}
          <button
            className="profile-button profile-button-primary"
            type="button"
            disabled={resumePending || extractPending || isPending || generatePending || hasUnsavedChanges}
            onClick={() => { void generateResume(); }}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3.75h7l4 4v12.5H7a2 2 0 0 1-2-2V5.75a2 2 0 0 1 2-2Z" /><path d="M14 4v4h4M8.5 12h7M8.5 15.5h7" /></svg>
            {generatePending ? "Generating Resume…" : "Generate Resume from Profile"}
          </button>
          {hasUnsavedChanges && <span className="resume-file-help" role="status">Save your profile before generating a resume.</span>}
        </div>
      </section>

      <section className="profile-card profile-information-card" aria-labelledby="profile-information-heading">
        <div className="profile-card-heading profile-info-heading">
          <h2 id="profile-information-heading">Profile Information</h2>
          <p>This context is used to accurately represent you in agent interactions.</p>
        </div>

        <section className="profile-section" aria-labelledby="personal-info-heading">
          <h3 id="personal-info-heading">Personal Info</h3>
          <div className="profile-field-grid">
            <TextField label="Full Name" name="full_name" value={values.full_name} onChange={(value) => updateField("full_name", value)} />
            <TextField label="Email" name="email" value={values.email} onChange={() => undefined} disabled />
            <TextField label="Phone Number" name="phone" placeholder="+1 (555) 000-0000" value={values.phone} onChange={(value) => updateField("phone", value)} />
            <TextField label="Location" name="location" placeholder="City, Country" value={values.location} onChange={(value) => updateField("location", value)} />
            <TextField label="LinkedIn URL" name="linkedin_url" value={values.linkedin_url} onChange={(value) => updateField("linkedin_url", value)} />
            <TextField label="Portfolio / GitHub" name="portfolio_url" value={values.portfolio_url} onChange={(value) => updateField("portfolio_url", value)} />
            <SelectField label="Work Authorization" name="work_authorization" value={values.work_authorization} onChange={(value) => updateField("work_authorization", value)} options={[{ label: "Citizen", value: "citizen" }, { label: "Permanent Resident", value: "permanent_resident" }, { label: "Visa Required", value: "visa_required" }]} />
          </div>
        </section>

        <section className="profile-section" aria-labelledby="professional-info-heading">
          <h3 id="professional-info-heading">Professional Info</h3>
          <div className="profile-field-grid">
            <TextField label="Current/Recent Job Title" name="current_title" value={values.current_title} onChange={(value) => updateField("current_title", value)} wide />
            <SelectField label="Experience Level" name="experience_level" value={values.experience_level} onChange={(value) => updateField("experience_level", value)} options={[{ label: "Junior", value: "junior" }, { label: "Mid", value: "mid" }, { label: "Senior", value: "senior" }, { label: "Lead", value: "lead" }]} />
            <TextField label="Years of Experience" name="years_experience" type="number" value={values.years_experience === null ? "" : String(values.years_experience)} onChange={(value) => updateField("years_experience", value === "" ? null : Number(value))} />
            <div className="profile-field profile-wide-field">
              <span>Skills</span>
              <div className="profile-tag-entry">
                <input className="profile-input" value={skillDraft} placeholder="Add a skill" onChange={(event) => setSkillDraft(event.currentTarget.value)} onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); addTag(skillDraft, values.skills, (next) => updateField("skills", next), () => setSkillDraft("")); } }} />
                <button className="profile-add-button" type="button" onClick={() => addTag(skillDraft, values.skills, (next) => updateField("skills", next), () => setSkillDraft(""))}>Add</button>
              </div>
              {values.skills.map((skill) => <input type="hidden" name="skills" value={skill} key={skill} />)}
              <div className="profile-tags">{values.skills.map((skill) => <span className="profile-tag" key={skill}>{skill}<button type="button" aria-label={`Remove ${skill}`} onClick={() => updateField("skills", values.skills.filter((item) => item !== skill))}>×</button></span>)}</div>
            </div>
            <div className="profile-field profile-wide-field">
              <span>Industries Worked In (Optional)</span>
              <div className="profile-tag-entry">
                <input className="profile-input" value={industryDraft} placeholder="E.g. FinTech, Healthcare" onChange={(event) => setIndustryDraft(event.currentTarget.value)} onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); addTag(industryDraft, values.industries, (next) => updateField("industries", next), () => setIndustryDraft("")); } }} />
                <button className="profile-add-button" type="button" onClick={() => addTag(industryDraft, values.industries, (next) => updateField("industries", next), () => setIndustryDraft(""))}>Add</button>
              </div>
              {values.industries.map((industry) => <input type="hidden" name="industries" value={industry} key={industry} />)}
              {values.industries.length > 0 && <div className="profile-tags">{values.industries.map((industry) => <span className="profile-tag" key={industry}>{industry}<button type="button" aria-label={`Remove ${industry}`} onClick={() => updateField("industries", values.industries.filter((item) => item !== industry))}>×</button></span>)}</div>}
            </div>
          </div>
        </section>

        <section className="profile-section" aria-labelledby="work-experience-heading">
          <div className="profile-section-title-row">
            <h3 id="work-experience-heading">Work Experience</h3>
            <button className="profile-add-role" type="button" disabled={values.work_experience.length >= 3} onClick={() => { if (values.work_experience.length < 3) { updateField("work_experience", [...values.work_experience, createBlankWorkExperience(String(nextRoleId.current++))]); } }}>+ Add role</button>
          </div>
          <div className="profile-role-list">
            {values.work_experience.map((role, index) => (
              <fieldset className="profile-role-card" key={role.id}>
                <legend className="profile-role-legend">Role {index + 1}</legend>
                {values.work_experience.length > 1 && <button className="profile-remove-role" type="button" onClick={() => updateField("work_experience", values.work_experience.filter((item) => item.id !== role.id))}>Remove role</button>}
                <div className="profile-field-grid">
                  <TextField label="Company Name" name={`work_experience_${role.id}_company`} value={role.company} onChange={(value) => updateRole(role.id, "company", value)} />
                  <TextField label="Job Title" name={`work_experience_${role.id}_title`} value={role.title} onChange={(value) => updateRole(role.id, "title", value)} />
                  <MonthField label="Start Date" name={`work_experience_${role.id}_start`} value={role.start_date} onChange={(value) => updateRole(role.id, "start_date", value)} />
                  <div className="profile-field">
                    <div className="profile-end-date-label">
                      <label id={`profile-month-work_experience_${role.id}_end-label`} htmlFor={`profile-month-work_experience_${role.id}_end`}>End Date</label>
                      <label className="profile-current-role"><input type="checkbox" name={`work_experience_${role.id}_current`} checked={role.currently_working} onChange={(event) => updateRole(role.id, "currently_working", event.currentTarget.checked)} /> Currently working here</label>
                    </div>
                    <MonthPicker
                      ariaLabelledBy={`profile-month-work_experience_${role.id}_end-label`}
                      disabled={role.currently_working}
                      id={`profile-month-work_experience_${role.id}_end`}
                      name={`work_experience_${role.id}_end`}
                      onChange={(value) => updateRole(role.id, "end_date", value)}
                      value={role.end_date}
                    />
                  </div>
                  <label className="profile-field profile-wide-field">
                    <span>Key Responsibilities</span>
                    <textarea className="profile-input profile-textarea" name={`work_experience_${role.id}_responsibilities`} value={role.responsibilities} onChange={(event) => updateRole(role.id, "responsibilities", event.currentTarget.value)} />
                  </label>
                </div>
              </fieldset>
            ))}
          </div>
        </section>

        <section className="profile-section" aria-labelledby="education-heading">
          <h3 id="education-heading">Education</h3>
          <div className="profile-field-grid">
            <SelectField label="Highest Degree" name="education_degree" value={values.education.degree} onChange={(value) => updateEducation("degree", value)} options={[{ label: "High School", value: "High School" }, { label: "Associate Degree", value: "Associate Degree" }, { label: "Bachelor's Degree", value: "Bachelor's Degree" }, { label: "Master's Degree", value: "Master's Degree" }, { label: "Doctorate", value: "Doctorate" }]} />
            <TextField label="Field of Study" name="education_field" value={values.education.field_of_study} onChange={(value) => updateEducation("field_of_study", value)} />
            <TextField label="Institution Name" name="education_institution" placeholder="E.g. State University" value={values.education.institution} onChange={(value) => updateEducation("institution", value)} />
            <TextField label="Graduation Year" name="education_year" placeholder="YYYY" value={values.education.graduation_year} onChange={(value) => updateEducation("graduation_year", value)} />
          </div>
        </section>

        <section className="profile-section" aria-labelledby="job-preferences-heading">
          <h3 id="job-preferences-heading">Job Preferences</h3>
          <div className="profile-field-grid">
            <TextField label="Job Titles Seeking" name="job_titles_seeking" value={values.job_titles_seeking.join(", ")} onChange={(value) => updateField("job_titles_seeking", splitList(value))} wide />
            <SelectField label="Remote Preference" name="remote_preference" value={values.remote_preference} onChange={(value) => updateField("remote_preference", value)} options={[{ label: "Remote", value: "remote" }, { label: "Onsite", value: "onsite" }, { label: "Hybrid", value: "hybrid" }, { label: "Any", value: "any" }]} />
            <TextField label="Salary Expectation (Optional)" name="salary_expectation" placeholder="E.g. $120k+" value={values.salary_expectation} onChange={(value) => updateField("salary_expectation", value)} />
            <TextField label="Preferred Locations (Optional)" name="preferred_locations" placeholder="E.g. New York, London" value={values.preferred_locations.join(", ")} onChange={(value) => updateField("preferred_locations", splitList(value))} />
          </div>
        </section>

        {actionState.message && <p className={`profile-save-message profile-save-message-${actionState.status}`} role={actionState.status === "error" ? "alert" : "status"}>{actionState.message}</p>}
        <button className="profile-save-button" type="submit" disabled={isPending}>{isPending ? "Saving Profile…" : "Save Profile"}</button>
      </section>
    </form>
  );
}
