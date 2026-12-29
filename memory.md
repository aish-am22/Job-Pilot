# Memory — JobPilot Homepage

Last updated: 2026-12-24 13:00 UTC

## What was built

- Completed the responsive landing page in `app/page.tsx` and its styles in `app/globals.css`, matching `Downloads/context/context/designs/landing-page.png` and retaining the reference copy.
- Added `components/layout/Brand.tsx`; the shared header/footer brand now uses only the larger logo asset, which already includes the JobPilot wordmark.
- Copied the logo and homepage visuals into `public/` (`logo.png`, dashboard demo, job list, agent log, testimonial image).
- Updated `app/layout.tsx` to load Inter and updated `Downloads/context/context/ui-registry.md` and `progress-tracker.md`.

## Decisions made

- Keep the homepage sections centered while making the surrounding page canvas white.
- Put the dashboard preview directly on a white stage without an extra rounded frame or shadow.
- Use the logo artwork alone at 140px desktop width and 116px on narrow screens.
- Context files live at `C:\Users\swarna.aishwarya_ran\Downloads\context\context`, not in the project root.

## Problems solved

- Source assets were in `Downloads/public/public`; copied required assets into the app's `public/` folder for Next.js serving.
- Removed duplicate JobPilot text next to the logo artwork.

## Current state

- Homepage is implemented; Feature 01 is marked complete. The progress tracker points to Feature 02 Auth next.
- The homepage CTA links target `/login` and `/find-jobs`; those routes are not yet implemented.
- No build or tests were run during this session.

## Next session starts with

- Run `/remember restore`, read the ordered project context files, then begin Feature 02 Auth. Read the installed Next.js guide and any relevant library skill/docs before implementing.

## Open questions

- None.

## Latest Session — Feature 04 Database Schema

Last updated: 2026-12-24 16:31 UTC

### What was built

- Added `supabase/schema.sql` with the `profiles`, `agent_runs`, `jobs`, and `agent_logs` tables, checks, indexes, grants, and RLS policies.
- Created the private `resumes` bucket, restricted to each user’s `resumes/{user_id}/resume.pdf` object path.
- Applied the schema to the connected Supabase project. The remote migration history now includes `feature_04_database_schema` and `feature_04_agent_logs_job_index`.
- Updated the external project `progress-tracker.md` and `ui-registry.md`; Feature 04 is complete and Feature 05 Profile Page UI is next.

### Decisions and current state

- The undefined “tailored fields” note was omitted because resume tailoring is out of scope.
- Supabase verification confirmed all four tables have RLS enabled, 11 table policies, four resume storage policies, and the private bucket.
- The performance advisor no longer reports an unindexed foreign key. It still reports unrelated existing findings: the exposed `public.rls_auto_enable()` function and disabled leaked password protection.
- No application tests were run. The Supabase CLI is not installed; schema application used the connected Supabase tool.

### Next session starts with

- Run `/remember restore`, read the ordered project context files, then begin Feature 05 Profile Page UI. Read the installed Next.js guide and relevant library skill/docs before implementation.

## Latest Session � Feature 06 Profile Save Logic

Last updated: 2026-12-24

### What was built

- Added `actions/profile.ts`, `lib/profile.ts`, and `types/profile.ts` for profile loading, validation, completion calculation, and saving.
- Updated `app/profile/page.tsx` to load the signed-in user's profile and generate a signed resume URL.
- Updated `components/profile/ProfileForm.tsx` to load and save profile fields, display completion and action feedback, and upload a resume.
- Configured a 6 MB Server Action request limit in `next.config.ts` for PDF uploads up to 5 MB.
- Updated the external `ui-registry.md` and `progress-tracker.md`; Feature 06 is complete and Feature 07 AI Profile Extraction from Resume is next.

### Decisions made

- Profile completion is derived from saved values across 11 required criteria; only `is_complete` is persisted.
- Resume files use the private Supabase bucket at `resumes/{user_id}/resume.pdf`; the database stores the stable object path and the page generates a signed URL.
- Work history requires all shown fields; end date is required unless the role is current.

### Problems solved

- Added PDF extension, signature, and 5 MB size validation before private storage upload.
- Profile writes are scoped to the authenticated user and preserve `cover_letter_tone` when it is not submitted.

### Current state

- TypeScript check and `next build` passed. No authenticated live save or upload was exercised.

### Next session starts with

- Run `/remember restore`, read the ordered project context files, then start Feature 07 AI Profile Extraction from Resume. Read the installed Next.js guide and relevant library skill/docs before implementation.

### Open questions

- None.

## Latest Session - Feature 07 Gemini Resume Extraction

Last updated: 2026-12-28

### What was built

- Added authenticated resume extraction in `app/api/resume/extract/route.ts`, using `pdf-parse` to read the user's private Supabase PDF and `@google/genai` to map profile fields.
- Updated `components/profile/ProfileForm.tsx` so extracted values replace the current unsaved form values; the user still reviews and saves them manually.
- Added a PDF.js worker setup using `pdf-parse/worker` and configured `serverExternalPackages` for `pdf-parse` and `@napi-rs/canvas` in `next.config.ts`.
- Updated project guidance in `Downloads/context/context` to identify Gemini for Feature 07 and keep OpenAI for other features.

### Decisions made

- Feature 07 uses `GEMINI_API_KEY` and model `gemini-3.5-flash-lite`; the API key must remain server-only.
- Gemini response output allows 2048 tokens, work responsibilities are kept concise, and `finishReason === "MAX_TOKENS"` is handled before JSON parsing.
- Extraction fills the form only; profile persistence remains behind the existing Save Profile action.

### Problems solved

- Replaced the OpenAI call after the user's OpenAI account returned an insufficient-quota error.
- Fixed the PDF.js fake-worker resolution failure by explicitly setting the worker and externalizing the relevant packages.
- Addressed Gemini responses truncated at the former 800-token output limit by increasing the cap and handling the MAX_TOKENS response.

### Current state

- Feature 07 is implemented. TypeScript typecheck and `git diff --check` passed after the latest Gemini truncation fix.
- End-to-end extraction with the user's current Gemini key has not been verified in this session; restart the dev server and retry.
- A Gemini key value was accidentally exposed in a tool output in the previous session. The user was advised to rotate it; verify that rotation/update happened before relying on the configured key. Do not store or repeat the key value.

### Next session starts with

- Run `/remember restore`, then continue from the Feature 07 state without rereading already completed work. Ask the user for the latest extraction result if they have retried; otherwise inspect any new logs and fix the route.

### Open questions

- Has the exposed Gemini API key been rotated and updated in `.env.local`?
- Does resume extraction now complete successfully end-to-end with the user's current resume and Gemini quota?

## Latest Session - Generated Resume Preview and Profile UI Cleanup

Last updated: 2026-12-28

### What was built

- Changed `app/api/resume/generate/route.ts` to return generated PDF bytes inline without uploading them or updating the profile's active resume path.
- Changed `components/profile/ProfileForm.tsx` to open the generated PDF directly in a separate browser tab; popup blocking and generation errors are surfaced in the profile UI.
- Updated `components/profile/GeneratedResume.tsx` spacing and line heights to prevent overlapping text while keeping the generated PDF to one page.
- Removed the presentation-only Connected Accounts / Connect LinkedIn card and its dedicated styles from `components/profile/ProfileForm.tsx` and `app/globals.css`. The LinkedIn URL profile field remains.
- Appended corresponding UI/progress notes to the external `Downloads/context/context/ui-registry.md` and `progress-tracker.md`.

### Decisions made

- Generated resume previews are temporary browser PDF previews and do not replace the active profile resume.
- Resume generation continues to use Gemini `gemini-3.5-flash-lite` and only restates/polishes supplied profile facts.

### Problems solved

- Generation had been replacing the profile's uploaded resume; the generation API no longer writes to Supabase Storage or changes `resume_pdf_url`.
- Increased PDF text line spacing and role/section margins; visually inspected the resulting one-page PDF with no visible overlaps.

### Current state

- TypeScript `tsc --noEmit` and `git diff --check` passed after the preview and profile card changes.
- A live generation opened a one-page PDF in Chrome. The profile still showed the same active resume link and filename before and after that run.
- The profile's currently saved item was already labeled `Generated resume.pdf` before the latest run due to an earlier replacement. The new behavior leaves it unchanged and does not restore the former upload.
- The live browser host was unavailable during the final check of the Connected Accounts removal; the component and styles are removed in source.

### Next session starts with

- If continuing UI work, restart/use the dev server and verify the profile page no longer displays Connected Accounts. If the original uploaded resume must be restored, ask the user to upload it again or locate an authorized backup; current code does not restore it.

### Open questions

- None for the implemented changes.

## Latest Session - Feature 11 Find Jobs Filters and Pagination

Last updated: 2026-12-28

### What was built

- Implemented URL-backed filters for all/high/low match scores, case-insensitive company or role search, score/newest/oldest sorting, and 20-result pagination in `app/find-jobs/page.tsx` and `components/find-jobs/FindJobsWorkspace.tsx`.
- Applied user-scoped filtering, sorting, exact counts, and pagination in the server-side Supabase query. Updated pagination links and result range labels, and added matching styles in `app/globals.css`.
- Fixed long company and role text overlapping adjacent table columns by truncating within cells and exposing the full value on hover.
- Updated `Downloads/context/context/progress-tracker.md` and `ui-registry.md`; Feature 11 is complete and Feature 12 Job Details Page is next.

### Decisions made

- Match thresholds remain High >=70 and Low <70. Search, filter, sort, and page state are represented by URL query parameters.
- Changing search, filter, or sort resets pagination to page 1; filtered result counts and page rows use the same query conditions.

### Problems solved

- Long company names and role titles overflowed into adjacent table columns. Table cells and company labels now clip with ellipses; title attributes provide the full text on hover.

### Current state

- Feature 11 and the table overlap fix are implemented. TypeScript `tsc --noEmit` and `git diff --check` passed. No tests were run.

### Next session starts with

- Run `/remember restore`, then begin Feature 12 Job Details Page using the ordered project context files and the relevant installed Next.js guide.

### Open questions

- None.

## Latest Session - Feature 12 Job Details and Description Preview

Last updated: 2026-12-28 11:30 UTC

### What was built

- Added `app/find-jobs/[id]/page.tsx` and `components/job-details/JobDetails.tsx` for the authenticated, user-scoped job details page, with the screenshot-matched responsive layout and saved job/match data.
- Linked company and role entries in `components/find-jobs/FindJobsWorkspace.tsx` to the details route. External job links are limited to HTTP(S) URLs and open in a new tab.
- Updated `types/jobs.ts`, `app/globals.css`, and the external `Downloads/context/context/ui-registry.md` and `progress-tracker.md`.
- Added an in-card full-posting link when an Adzuna description preview ends with an ellipsis.

### Decisions made

- Feature 12 shows Company Research as an empty state; its button remains disabled until Feature 13.
- Adzuna's search API supplies a description snippet. When the saved snippet ends in an ellipsis, the page explains that it is a preview and links to the full posting.

### Problems solved

- Job details are loaded from Supabase with both the job ID and authenticated user ID, so another user's job cannot be viewed through the route.
- The description cutoff was traced to Adzuna's snippet response, not a CSS clamp. The description card now links to the full posting when the snippet visibly ends in an ellipsis.

### Current state

- Feature 12 is implemented and marked complete in the project progress tracker. The preview link and empty-state research behavior are documented in the UI registry.
- No build or tests were run for Feature 12 or the description preview change.

### Next session starts with

- Begin Feature 13 Company Research Agent. Read the ordered project context files and the relevant installed Next.js guidance before implementation.

### Open questions

- None for Feature 12. The full description is available through the external job posting link because the Adzuna search result only provides a snippet.
