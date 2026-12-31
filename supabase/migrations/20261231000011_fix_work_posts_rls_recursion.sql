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
grant usage on schema private to authenticated;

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

revoke all on function private.is_accepted_work_applicant(uuid) from public, anon, service_role;
grant execute on function private.is_accepted_work_applicant(uuid) to authenticated;

-- Verify the migration role owning this helper can bypass FORCE ROW LEVEL SECURITY on work_applications
do $$
declare
  v_owner_bypass boolean;
begin
  select (r.rolsuper or r.rolbypassrls)
  into v_owner_bypass
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  join pg_roles r on r.oid = p.proowner
  where n.nspname = 'private'
    and p.proname = 'is_accepted_work_applicant'
    and pg_get_function_identity_arguments(p.oid) = 'target_post_id uuid';

  if v_owner_bypass is distinct from true then
    raise exception 'Migration role owning private.is_accepted_work_applicant(uuid) must have SUPERUSER or BYPASSRLS under FORCE ROW LEVEL SECURITY';
  end if;
end $$;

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

-- Conditionally ensure ENABLE + FORCE ROW LEVEL SECURITY without unnecessary locks on rerun
do $$
declare
  v_rls_wp boolean;
  v_force_wp boolean;
  v_rls_wa boolean;
  v_force_wa boolean;
begin
  select relrowsecurity, relforcerowsecurity
  into v_rls_wp, v_force_wp
  from pg_class
  where oid = 'public.work_posts'::regclass;

  if not coalesce(v_rls_wp, false) then
    alter table public.work_posts enable row level security;
  end if;
  if not coalesce(v_force_wp, false) then
    alter table public.work_posts force row level security;
  end if;

  select relrowsecurity, relforcerowsecurity
  into v_rls_wa, v_force_wa
  from pg_class
  where oid = 'public.work_applications'::regclass;

  if not coalesce(v_rls_wa, false) then
    alter table public.work_applications enable row level security;
  end if;
  if not coalesce(v_force_wa, false) then
    alter table public.work_applications force row level security;
  end if;
end $$;

commit;
