-- Phase 2: Agro Setu Common Profile Extensions, Role-Specific Profiles, Location Privacy & Storage RLS
-- Fixed stack: Supabase PostgreSQL

begin;

-- 1. Extend existing public.profiles with state and privacy-aware geospatial location fields
alter table public.profiles
  add column if not exists state text check (state is null or char_length(trim(state)) <= 80),
  add column if not exists latitude double precision check (latitude is null or (latitude >= -90 and latitude <= 90)),
  add column if not exists longitude double precision check (longitude is null or (longitude >= -180 and longitude <= 180)),
  add column if not exists location_label text check (location_label is null or char_length(trim(location_label)) <= 160),
  add column if not exists share_exact_location boolean not null default false,
  add column if not exists service_radius_km integer not null default 15 check (service_radius_km between 1 and 250);

alter table public.profiles
  drop constraint if exists chk_profiles_lat_lng_pair;
alter table public.profiles
  add constraint chk_profiles_lat_lng_pair
  check ((latitude is null and longitude is null) or (latitude is not null and longitude is not null));

create index if not exists idx_profiles_state_district
  on public.profiles(state, district)
  where state is not null or district is not null;

create index if not exists idx_profiles_coordinates
  on public.profiles(latitude, longitude)
  where latitude is not null and longitude is not null;

-- Update column-level least privilege for authenticated users (never allowing role, role_verified, is_active, id, email)
revoke update on public.profiles from authenticated;
grant update (
  full_name,
  phone,
  preferred_language,
  state,
  district,
  taluk,
  village,
  avatar_url,
  latitude,
  longitude,
  location_label,
  share_exact_location,
  service_radius_km
) on public.profiles to authenticated;

-- 2. Role-specific profile table: Farmer
create table if not exists public.farmer_profiles (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  farm_name text check (farm_name is null or char_length(trim(farm_name)) <= 120),
  farm_size_acres numeric(8, 2) check (farm_size_acres is null or (farm_size_acres > 0 and farm_size_acres <= 50000)),
  irrigation_type text check (
    irrigation_type is null
    or irrigation_type in ('rainfed', 'borewell', 'canal', 'drip', 'sprinkler', 'mixed')
  ),
  crops text[] not null default '{}' check (coalesce(array_length(crops, 1), 0) <= 30),
  farm_location_notes text check (farm_location_notes is null or char_length(trim(farm_location_notes)) <= 300),
  labour_needed boolean not null default false,
  labour_requirements text check (labour_requirements is null or char_length(trim(labour_requirements)) <= 500),
  preferred_contact_method text not null default 'phone' check (
    preferred_contact_method in ('phone', 'whatsapp', 'in_app')
  ),
  preferred_contact_hours text check (preferred_contact_hours is null or char_length(trim(preferred_contact_hours)) <= 80),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_farmer_profiles_crops on public.farmer_profiles using gin (crops);
create index if not exists idx_farmer_profiles_labour_needed on public.farmer_profiles(labour_needed) where labour_needed = true;

drop trigger if exists trg_farmer_profiles_updated_at on public.farmer_profiles;
create trigger trg_farmer_profiles_updated_at
  before update on public.farmer_profiles
  for each row
  execute function public.set_updated_at();

alter table public.farmer_profiles enable row level security;
alter table public.farmer_profiles force row level security;

revoke all on public.farmer_profiles from anon, authenticated;
grant select, insert, update, delete on public.farmer_profiles to authenticated;

drop policy if exists "Farmers can view own farmer profile" on public.farmer_profiles;
create policy "Farmers can view own farmer profile"
  on public.farmer_profiles
  for select
  to authenticated
  using (auth.uid() = user_id or public.current_user_is_admin());

drop policy if exists "Farmers can insert own farmer profile" on public.farmer_profiles;
create policy "Farmers can insert own farmer profile"
  on public.farmer_profiles
  for insert
  to authenticated
  with check (
    auth.uid() = user_id
    and exists (
      select 1
      from public.profiles p
      where p.id = auth.uid()
        and p.role = 'farmer'
        and p.is_active = true
    )
  );

drop policy if exists "Farmers can update own farmer profile" on public.farmer_profiles;
create policy "Farmers can update own farmer profile"
  on public.farmer_profiles
  for update
  to authenticated
  using (auth.uid() = user_id or public.current_user_is_admin())
  with check (
    (
      auth.uid() = user_id
      and exists (
        select 1
        from public.profiles p
        where p.id = auth.uid()
          and p.role = 'farmer'
          and p.is_active = true
      )
    )
    or public.current_user_is_admin()
  );

drop policy if exists "Admins can delete farmer profiles" on public.farmer_profiles;
create policy "Admins can delete farmer profiles"
  on public.farmer_profiles
  for delete
  to authenticated
  using (public.current_user_is_admin());

-- 3. Role-specific profile table: Labour
create table if not exists public.labour_profiles (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  work_categories text[] not null default '{}' check (coalesce(array_length(work_categories, 1), 0) <= 20),
  skills text[] not null default '{}' check (coalesce(array_length(skills, 1), 0) <= 30),
  experience_years integer not null default 0 check (experience_years between 0 and 70),
  availability_status text not null default 'available' check (
    availability_status in ('available', 'busy', 'seasonal', 'unavailable')
  ),
  available_days text[] not null default '{}' check (coalesce(array_length(available_days, 1), 0) <= 7),
  preferred_work_locations text[] not null default '{}' check (coalesce(array_length(preferred_work_locations, 1), 0) <= 25),
  expected_wage_amount integer check (expected_wage_amount is null or (expected_wage_amount > 0 and expected_wage_amount <= 100000)),
  expected_wage_unit text not null default 'per_day' check (
    expected_wage_unit in ('per_day', 'per_hour', 'per_acre', 'contract')
  ),
  work_description text check (work_description is null or char_length(trim(work_description)) <= 800),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_labour_profiles_categories on public.labour_profiles using gin (work_categories);
create index if not exists idx_labour_profiles_locations on public.labour_profiles using gin (preferred_work_locations);
create index if not exists idx_labour_profiles_availability on public.labour_profiles(availability_status);

drop trigger if exists trg_labour_profiles_updated_at on public.labour_profiles;
create trigger trg_labour_profiles_updated_at
  before update on public.labour_profiles
  for each row
  execute function public.set_updated_at();

alter table public.labour_profiles enable row level security;
alter table public.labour_profiles force row level security;

revoke all on public.labour_profiles from anon, authenticated;
grant select, insert, update, delete on public.labour_profiles to authenticated;

drop policy if exists "Labour can view own labour profile" on public.labour_profiles;
create policy "Labour can view own labour profile"
  on public.labour_profiles
  for select
  to authenticated
  using (auth.uid() = user_id or public.current_user_is_admin());

drop policy if exists "Labour can insert own labour profile" on public.labour_profiles;
create policy "Labour can insert own labour profile"
  on public.labour_profiles
  for insert
  to authenticated
  with check (
    auth.uid() = user_id
    and exists (
      select 1
      from public.profiles p
      where p.id = auth.uid()
        and p.role = 'labour'
        and p.is_active = true
    )
  );

drop policy if exists "Labour can update own labour profile" on public.labour_profiles;
create policy "Labour can update own labour profile"
  on public.labour_profiles
  for update
  to authenticated
  using (auth.uid() = user_id or public.current_user_is_admin())
  with check (
    (
      auth.uid() = user_id
      and exists (
        select 1
        from public.profiles p
        where p.id = auth.uid()
          and p.role = 'labour'
          and p.is_active = true
      )
    )
    or public.current_user_is_admin()
  );

drop policy if exists "Admins can delete labour profiles" on public.labour_profiles;
create policy "Admins can delete labour profiles"
  on public.labour_profiles
  for delete
  to authenticated
  using (public.current_user_is_admin());

-- 4. Role-specific profile table: Vehicle Owner
create table if not exists public.vehicle_owner_profiles (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  business_name text check (business_name is null or char_length(trim(business_name)) <= 120),
  vehicle_categories text[] not null default '{}' check (coalesce(array_length(vehicle_categories, 1), 0) <= 20),
  vehicle_details jsonb not null default '[]'::jsonb check (jsonb_typeof(vehicle_details) = 'array'),
  service_locations text[] not null default '{}' check (coalesce(array_length(service_locations, 1), 0) <= 25),
  availability_status text not null default 'available' check (
    availability_status in ('available', 'booked', 'maintenance', 'unavailable')
  ),
  rental_rate_amount integer check (rental_rate_amount is null or (rental_rate_amount > 0 and rental_rate_amount <= 500000)),
  rental_rate_unit text not null default 'per_hour' check (
    rental_rate_unit in ('per_hour', 'per_day', 'per_acre', 'per_trip')
  ),
  includes_operator boolean not null default true,
  includes_fuel boolean not null default false,
  rental_notes text check (rental_notes is null or char_length(trim(rental_notes)) <= 800),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_vehicle_owner_categories on public.vehicle_owner_profiles using gin (vehicle_categories);
create index if not exists idx_vehicle_owner_locations on public.vehicle_owner_profiles using gin (service_locations);
create index if not exists idx_vehicle_owner_availability on public.vehicle_owner_profiles(availability_status);

drop trigger if exists trg_vehicle_owner_profiles_updated_at on public.vehicle_owner_profiles;
create trigger trg_vehicle_owner_profiles_updated_at
  before update on public.vehicle_owner_profiles
  for each row
  execute function public.set_updated_at();

alter table public.vehicle_owner_profiles enable row level security;
alter table public.vehicle_owner_profiles force row level security;

revoke all on public.vehicle_owner_profiles from anon, authenticated;
grant select, insert, update, delete on public.vehicle_owner_profiles to authenticated;

drop policy if exists "Vehicle owners can view own vehicle profile" on public.vehicle_owner_profiles;
create policy "Vehicle owners can view own vehicle profile"
  on public.vehicle_owner_profiles
  for select
  to authenticated
  using (auth.uid() = user_id or public.current_user_is_admin());

drop policy if exists "Vehicle owners can insert own vehicle profile" on public.vehicle_owner_profiles;
create policy "Vehicle owners can insert own vehicle profile"
  on public.vehicle_owner_profiles
  for insert
  to authenticated
  with check (
    auth.uid() = user_id
    and exists (
      select 1
      from public.profiles p
      where p.id = auth.uid()
        and p.role = 'vehicle_owner'
        and p.is_active = true
    )
  );

drop policy if exists "Vehicle owners can update own vehicle profile" on public.vehicle_owner_profiles;
create policy "Vehicle owners can update own vehicle profile"
  on public.vehicle_owner_profiles
  for update
  to authenticated
  using (auth.uid() = user_id or public.current_user_is_admin())
  with check (
    (
      auth.uid() = user_id
      and exists (
        select 1
        from public.profiles p
        where p.id = auth.uid()
          and p.role = 'vehicle_owner'
          and p.is_active = true
      )
    )
    or public.current_user_is_admin()
  );

drop policy if exists "Admins can delete vehicle profiles" on public.vehicle_owner_profiles;
create policy "Admins can delete vehicle profiles"
  on public.vehicle_owner_profiles
  for delete
  to authenticated
  using (public.current_user_is_admin());

-- 5. Privacy-preserving location accessor: never returns precise private coordinates without permission
create or replace function public.get_safe_profile_location(target_user_id uuid)
returns table (
  user_id uuid,
  state text,
  district text,
  taluk text,
  service_radius_km integer,
  latitude double precision,
  longitude double precision,
  is_exact boolean
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  return query
  select
    p.id as user_id,
    p.state,
    p.district,
    p.taluk,
    p.service_radius_km,
    case
      when p.id = auth.uid() or public.current_user_is_admin() or p.share_exact_location = true
        then p.latitude
      else null
    end as latitude,
    case
      when p.id = auth.uid() or public.current_user_is_admin() or p.share_exact_location = true
        then p.longitude
      else null
    end as longitude,
    (p.id = auth.uid() or public.current_user_is_admin() or p.share_exact_location = true) as is_exact
  from public.profiles p
  where p.id = target_user_id
    and p.is_active = true;
end;
$$;

revoke all on function public.get_safe_profile_location(uuid) from public, anon;
grant execute on function public.get_safe_profile_location(uuid) to authenticated;

-- 6. Private Supabase Storage bucket for profile photos (scoped strictly to {auth.uid()}/...)
do $$
begin
  if exists (
    select 1
    from information_schema.tables
    where table_schema = 'storage'
      and table_name = 'buckets'
  ) then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values (
      'profile-photos',
      'profile-photos',
      false,
      2097152,
      array['image/jpeg', 'image/png', 'image/webp']
    )
    on conflict (id) do update
    set
      public = false,
      file_size_limit = 2097152,
      allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];
  end if;
end
$$;

do $$
begin
  if exists (
    select 1
    from information_schema.tables
    where table_schema = 'storage'
      and table_name = 'objects'
  ) then
    execute 'drop policy if exists "Users can view own profile photos" on storage.objects';
    execute $pol$
      create policy "Users can view own profile photos"
        on storage.objects
        for select
        to authenticated
        using (
          bucket_id = 'profile-photos'
          and (
            (storage.foldername(name))[1] = auth.uid()::text
            or public.current_user_is_admin()
          )
        )
    $pol$;

    execute 'drop policy if exists "Users can upload own profile photos" on storage.objects';
    execute $pol$
      create policy "Users can upload own profile photos"
        on storage.objects
        for insert
        to authenticated
        with check (
          bucket_id = 'profile-photos'
          and (storage.foldername(name))[1] = auth.uid()::text
        )
    $pol$;

    execute 'drop policy if exists "Users can update own profile photos" on storage.objects';
    execute $pol$
      create policy "Users can update own profile photos"
        on storage.objects
        for update
        to authenticated
        using (
          bucket_id = 'profile-photos'
          and (storage.foldername(name))[1] = auth.uid()::text
        )
        with check (
          bucket_id = 'profile-photos'
          and (storage.foldername(name))[1] = auth.uid()::text
        )
    $pol$;

    execute 'drop policy if exists "Users can delete own profile photos" on storage.objects';
    execute $pol$
      create policy "Users can delete own profile photos"
        on storage.objects
        for delete
        to authenticated
        using (
          bucket_id = 'profile-photos'
          and (
            (storage.foldername(name))[1] = auth.uid()::text
            or public.current_user_is_admin()
          )
        )
    $pol$;
  end if;
end
$$;

commit;
