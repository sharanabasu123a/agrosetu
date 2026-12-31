-- Migration 0011: Fix RLS infinite recursion (42P17) between work_posts and work_applications
--
-- Root cause:
--   "Farmers and accepted workers can select work posts" (Migration 0004) on public.work_posts
--   queries public.work_applications, while "Applicants and post owners can view applications"
--   (Migration 0004) on public.work_applications queries public.work_posts, producing a
--   mutual RLS cycle (SQLSTATE 42P17) on direct work_posts SELECT/UPDATE/DELETE and
--   work_applications SELECT operations.
--
-- Fix:
--   Move the accepted-applicant membership check into an unexposed private-schema
--   SECURITY DEFINER helper with an empty search_path and explicit auth.uid() guard,
--   preserving all existing authorization rules and FORCE ROW LEVEL SECURITY.

begin;

create schema if not exists private;

revoke all on schema private from public, anon;
grant usage on schema private to authenticated, service_role;

create or replace function private.is_accepted_work_applicant(target_post_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    auth.uid() is not null
    and target_post_id is not null
    and exists (
      select 1
      from public.work_applications wa
      where wa.work_post_id = target_post_id
        and wa.labour_id = auth.uid()
        and wa.status = 'accepted'::public.work_application_status
    );
$$;

revoke all on function private.is_accepted_work_applicant(uuid) from public, anon;
grant execute on function private.is_accepted_work_applicant(uuid) to authenticated, service_role;

drop policy if exists "Farmers and accepted workers can select work posts" on public.work_posts;
create policy "Farmers and accepted workers can select work posts"
  on public.work_posts
  for select
  to authenticated
  using (
    auth.uid() = farmer_id
    or public.current_user_is_admin()
    or (
      share_exact_location = true
      and private.is_accepted_work_applicant(work_posts.id)
    )
  );

alter table public.work_posts enable row level security;
alter table public.work_posts force row level security;
alter table public.work_applications enable row level security;
alter table public.work_applications force row level security;

commit;
