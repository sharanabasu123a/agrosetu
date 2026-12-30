-- Phase 1: Agro Setu Authentication Profiles, Role Enum, Triggers & RLS Policies
-- Fixed stack: Supabase PostgreSQL

begin;

-- 1. Role enumeration (farmer, labour, vehicle_owner; admin reserved for backend provisioning only)
do $$
begin
  if not exists (
    select 1
    from pg_type t
    join pg_namespace n on n.oid = t.typnamespace
    where t.typname = 'user_role'
      and n.nspname = 'public'
  ) then
    create type public.user_role as enum (
      'farmer',
      'labour',
      'vehicle_owner',
      'admin'
    );
  end if;
end
$$;

-- 2. User profiles table linked 1:1 with auth.users
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role public.user_role not null default 'farmer',
  full_name text not null check (char_length(trim(full_name)) between 2 and 120),
  email text,
  phone text unique check (phone is null or phone ~ '^\+[1-9][0-9]{7,14}$'),
  preferred_language text not null default 'en' check (preferred_language in ('en', 'kn')),
  district text check (district is null or char_length(trim(district)) <= 80),
  taluk text check (taluk is null or char_length(trim(taluk)) <= 80),
  village text check (village is null or char_length(trim(village)) <= 120),
  avatar_url text,
  role_verified boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_profiles_role on public.profiles(role);
create index if not exists idx_profiles_district on public.profiles(district) where district is not null;

-- 3. Helper: keep updated_at fresh
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at := timezone('utc', now());
  return new;
end;
$$;

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row
  execute function public.set_updated_at();

-- 4. Helper: check whether current authenticated user is an active admin (avoids recursive RLS)
create or replace function public.current_user_is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role = 'admin'
      and is_active = true
  );
$$;

revoke all on function public.current_user_is_admin() from public, anon;
grant execute on function public.current_user_is_admin() to authenticated;

-- 5. Helper: block unauthorized self-role escalation and privileged column tampering
-- SECURITY INVOKER ensures `current_user` reflects the actual invoking SQL role
-- (e.g. 'authenticated' or 'anon') rather than escalating to function owner 'postgres'.
create or replace function public.protect_profile_privileged_columns()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
declare
  caller_role text := current_user::text;
  is_backend boolean := (
    caller_role in ('postgres', 'supabase_admin', 'supabase_auth_admin', 'service_role')
  );
begin
  if is_backend then
    return new;
  end if;

  if caller_role = 'authenticated' and public.current_user_is_admin() then
    return new;
  end if;

  if new.id is distinct from old.id then
    raise exception 'Unauthorized: profile id cannot be changed'
      using errcode = '42501';
  end if;

  if new.role is distinct from old.role then
    raise exception 'Unauthorized: users cannot change their own role'
      using errcode = '42501';
  end if;

  if new.role_verified is distinct from old.role_verified then
    raise exception 'Unauthorized: users cannot self-verify roles'
      using errcode = '42501';
  end if;

  if new.is_active is distinct from old.is_active then
    raise exception 'Unauthorized: account active status cannot be self-modified'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_protect_profile_privileged_columns on public.profiles;
create trigger trg_protect_profile_privileged_columns
  before update on public.profiles
  for each row
  execute function public.protect_profile_privileged_columns();

-- 6. Signup trigger: auto-create profile when a user is created in auth.users
-- Never allow self-registration as 'admin'; only 'farmer', 'labour', 'vehicle_owner' are permitted.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  requested_role text := nullif(trim(coalesce(new.raw_user_meta_data ->> 'role', '')), '');
  resolved_role public.user_role;
  requested_lang text := nullif(trim(coalesce(new.raw_user_meta_data ->> 'preferred_language', '')), '');
  resolved_lang text;
  raw_name text := trim(coalesce(new.raw_user_meta_data ->> 'full_name', ''));
  resolved_name text;
  raw_phone text := nullif(trim(coalesce(new.phone, new.raw_user_meta_data ->> 'phone', '')), '');
  resolved_phone text;
  raw_district text := nullif(trim(coalesce(new.raw_user_meta_data ->> 'district', '')), '');
begin
  if requested_role is null then
    resolved_role := 'farmer'::public.user_role;
  elsif requested_role in ('farmer', 'labour', 'vehicle_owner') then
    resolved_role := requested_role::public.user_role;
  else
    raise exception 'Invalid signup role: %', requested_role
      using errcode = '22023';
  end if;

  if requested_lang in ('en', 'kn') then
    resolved_lang := requested_lang;
  else
    resolved_lang := 'en';
  end if;

  if char_length(raw_name) >= 2 then
    resolved_name := left(raw_name, 120);
  else
    resolved_name := left(
      coalesce(nullif(split_part(coalesce(new.email, ''), '@', 1), ''), raw_phone, 'Agro Setu User'),
      120
    );
    if char_length(resolved_name) < 2 then
      resolved_name := 'Agro Setu User';
    end if;
  end if;

  if raw_phone is not null and raw_phone ~ '^\+[1-9][0-9]{7,14}$' then
    resolved_phone := raw_phone;
  else
    resolved_phone := null;
  end if;

  insert into public.profiles (
    id,
    role,
    full_name,
    email,
    phone,
    preferred_language,
    district
  )
  values (
    new.id,
    resolved_role,
    resolved_name,
    new.email,
    resolved_phone,
    resolved_lang,
    left(raw_district, 80)
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute function public.handle_new_user();

-- 7. Sync contact changes from auth.users -> public.profiles
create or replace function public.sync_user_contact_from_auth()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  normalized_phone text;
begin
  if new.phone is not null and new.phone ~ '^\+[1-9][0-9]{7,14}$' then
    normalized_phone := new.phone;
  else
    normalized_phone := null;
  end if;

  update public.profiles
  set
    email = new.email,
    phone = coalesce(normalized_phone, phone),
    updated_at = timezone('utc', now())
  where id = new.id;

  return new;
end;
$$;

drop trigger if exists on_auth_user_contact_updated on auth.users;
create trigger on_auth_user_contact_updated
  after update of email, phone on auth.users
  for each row
  execute function public.sync_user_contact_from_auth();

-- 8. Row Level Security & Column-Level Least Privilege
alter table public.profiles enable row level security;
alter table public.profiles force row level security;

revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
grant update (full_name, preferred_language, district, taluk, village, avatar_url)
  on public.profiles to authenticated;

drop policy if exists "Users can view their own profile" on public.profiles;
create policy "Users can view their own profile"
  on public.profiles
  for select
  to authenticated
  using (auth.uid() = id);

drop policy if exists "Admins can view all profiles" on public.profiles;
create policy "Admins can view all profiles"
  on public.profiles
  for select
  to authenticated
  using (public.current_user_is_admin());

drop policy if exists "Users can update own safe profile fields" on public.profiles;
create policy "Users can update own safe profile fields"
  on public.profiles
  for update
  to authenticated
  using (auth.uid() = id and is_active = true)
  with check (
    auth.uid() = id
    and is_active = true
  );

drop policy if exists "Admins can manage profiles" on public.profiles;
create policy "Admins can manage profiles"
  on public.profiles
  for all
  to authenticated
  using (public.current_user_is_admin())
  with check (public.current_user_is_admin());

commit;
