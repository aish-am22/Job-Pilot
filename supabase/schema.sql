-- JobPilot Feature 04: database schema and private resume storage.
-- The resumes object path is resumes/{user_id}/resume.pdf within the resumes bucket.

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text,
  email text,
  phone text,
  location text,
  current_title text,
  experience_level text check (
    experience_level is null or experience_level in ('junior', 'mid', 'senior', 'lead')
  ),
  years_experience integer check (years_experience is null or years_experience >= 0),
  skills text[] not null default '{}',
  industries text[] not null default '{}',
  work_experience jsonb not null default '[]'::jsonb,
  education jsonb not null default '{}'::jsonb,
  job_titles_seeking text[] not null default '{}',
  remote_preference text check (
    remote_preference is null or remote_preference in ('remote', 'onsite', 'hybrid', 'any')
  ),
  preferred_locations text[] not null default '{}',
  salary_expectation text,
  cover_letter_tone text check (
    cover_letter_tone is null or cover_letter_tone in ('formal', 'casual', 'enthusiastic')
  ),
  linkedin_url text,
  portfolio_url text,
  work_authorization text check (
    work_authorization is null or work_authorization in (
      'citizen',
      'permanent_resident',
      'visa_required'
    )
  ),
  resume_pdf_url text,
  is_complete boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.agent_runs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  status text not null default 'running'
    check (status in ('running', 'completed', 'failed')),
  job_title_searched text not null,
  location_searched text not null,
  jobs_found integer not null default 0 check (jobs_found >= 0),
  started_at timestamptz not null default now(),
  completed_at timestamptz
);

create table public.jobs (
  id uuid primary key default gen_random_uuid(),
  run_id uuid references public.agent_runs (id) on delete set null,
  user_id uuid not null references public.profiles (id) on delete cascade,
  source text not null check (source in ('search', 'url')),
  source_url text,
  external_apply_url text,
  title text not null,
  company text not null,
  location text,
  salary text,
  job_type text check (
    job_type is null or job_type in ('fulltime', 'parttime', 'contract')
  ),
  about_role text,
  responsibilities text[] not null default '{}',
  requirements text[] not null default '{}',
  nice_to_have text[] not null default '{}',
  benefits text[] not null default '{}',
  about_company text,
  match_score integer check (match_score is null or match_score between 0 and 100),
  match_reason text,
  matched_skills text[] not null default '{}',
  missing_skills text[] not null default '{}',
  company_research jsonb,
  found_at timestamptz not null default now()
);

create table public.agent_logs (
  id uuid primary key default gen_random_uuid(),
  run_id uuid not null references public.agent_runs (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  message text not null,
  level text not null default 'info'
    check (level in ('info', 'success', 'warning', 'error')),
  job_id uuid references public.jobs (id) on delete set null,
  created_at timestamptz not null default now()
);

create index agent_runs_user_started_at_idx
  on public.agent_runs (user_id, started_at desc);
create index jobs_user_found_at_idx
  on public.jobs (user_id, found_at desc);
create index jobs_user_match_score_idx
  on public.jobs (user_id, match_score desc);
create index jobs_run_id_idx
  on public.jobs (run_id);
create index agent_logs_user_created_at_idx
  on public.agent_logs (user_id, created_at desc);
create index agent_logs_run_id_idx
  on public.agent_logs (run_id);
create index agent_logs_job_id_idx
  on public.agent_logs (job_id);

alter table public.profiles enable row level security;
alter table public.agent_runs enable row level security;
alter table public.jobs enable row level security;
alter table public.agent_logs enable row level security;

create policy "Users can read their own profile"
  on public.profiles for select to authenticated
  using ((select auth.uid()) = id);
create policy "Users can create their own profile"
  on public.profiles for insert to authenticated
  with check ((select auth.uid()) = id);
create policy "Users can update their own profile"
  on public.profiles for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

create policy "Users can read their own agent runs"
  on public.agent_runs for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "Users can create their own agent runs"
  on public.agent_runs for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "Users can update their own agent runs"
  on public.agent_runs for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can read their own jobs"
  on public.jobs for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "Users can create their own jobs"
  on public.jobs for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "Users can update their own jobs"
  on public.jobs for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can read their own agent logs"
  on public.agent_logs for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "Users can create their own agent logs"
  on public.agent_logs for insert to authenticated
  with check ((select auth.uid()) = user_id);

grant usage on schema public to authenticated;
grant select, insert, update on public.profiles to authenticated;
grant select, insert, update on public.agent_runs to authenticated;
grant select, insert, update on public.jobs to authenticated;
grant select, insert on public.agent_logs to authenticated;

insert into storage.buckets (id, name, public, allowed_mime_types)
values ('resumes', 'resumes', false, array['application/pdf'])
on conflict (id) do nothing;

create policy "Users can read their own resume"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'resumes'
    and name = 'resumes/' || (select auth.uid())::text || '/resume.pdf'
  );
create policy "Users can upload their own resume"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'resumes'
    and name = 'resumes/' || (select auth.uid())::text || '/resume.pdf'
  );
create policy "Users can replace their own resume"
  on storage.objects for update to authenticated
  using (
    bucket_id = 'resumes'
    and name = 'resumes/' || (select auth.uid())::text || '/resume.pdf'
  )
  with check (
    bucket_id = 'resumes'
    and name = 'resumes/' || (select auth.uid())::text || '/resume.pdf'
  );
create policy "Users can delete their own resume"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'resumes'
    and name = 'resumes/' || (select auth.uid())::text || '/resume.pdf'
  );

