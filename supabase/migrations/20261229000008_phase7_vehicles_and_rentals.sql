-- Phase 7: Vehicle Marketplace, Rental Booking System, Private Vehicle Docs & Vehicle Chat Integration
-- Fixed stack: Supabase PostgreSQL + SSR + RLS + Storage + Realtime

begin;

-- 1. Enumerations for Phase 7 vehicle listings & rental booking workflow
do $$
begin
  if not exists (
    select 1 from pg_type t
    join pg_namespace n on n.oid = t.typnamespace
    where t.typname = 'vehicle_category' and n.nspname = 'public'
  ) then
    create type public.vehicle_category as enum (
      'tractor',
      'harvester',
      'jcb_excavator',
      'trailer',
      'transport_vehicle',
      'sprayer',
      'other_machinery'
    );
  end if;

  if not exists (
    select 1 from pg_type t
    join pg_namespace n on n.oid = t.typnamespace
    where t.typname = 'vehicle_listing_status' and n.nspname = 'public'
  ) then
    create type public.vehicle_listing_status as enum (
      'draft',
      'active',
      'paused',
      'archived'
    );
  end if;

  if not exists (
    select 1 from pg_type t
    join pg_namespace n on n.oid = t.typnamespace
    where t.typname = 'vehicle_booking_status' and n.nspname = 'public'
  ) then
    create type public.vehicle_booking_status as enum (
      'pending',
      'accepted',
      'rejected',
      'confirmed',
      'in_progress',
      'completed',
      'cancelled',
      'disputed'
    );
  end if;
end
$$;

-- 2. Vehicles listing table
create table if not exists public.vehicles (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  category public.vehicle_category not null,
  title text not null check (char_length(trim(title)) between 4 and 140),
  brand text not null check (char_length(trim(brand)) between 2 and 60),
  model text not null check (char_length(trim(model)) between 1 and 80),
  description text not null check (char_length(trim(description)) between 10 and 2000),
  manufacturing_year integer not null check (manufacturing_year between 1970 and 2035),
  capacity_specs text check (capacity_specs is null or char_length(trim(capacity_specs)) <= 400),
  rental_rate_amount numeric(10, 2) not null check (rental_rate_amount > 0 and rental_rate_amount <= 500000),
  rental_rate_unit text not null default 'per_hour' check (rental_rate_unit in ('per_hour', 'per_day', 'per_acre', 'per_trip')),
  minimum_rental_hours integer not null default 2 check (minimum_rental_hours between 1 and 720),
  includes_operator boolean not null default true,
  includes_fuel boolean not null default false,
  availability_status text not null default 'available' check (availability_status in ('available', 'booked', 'maintenance', 'unavailable')),
  listing_status public.vehicle_listing_status not null default 'draft',
  registration_verified boolean not null default false,
  state text check (state is null or char_length(trim(state)) <= 80),
  district text check (district is null or char_length(trim(district)) <= 80),
  taluk text check (taluk is null or char_length(trim(taluk)) <= 80),
  village text check (village is null or char_length(trim(village)) <= 120),
  location_label text check (location_label is null or char_length(trim(location_label)) <= 160),
  latitude double precision not null check (latitude between -90 and 90),
  longitude double precision not null check (longitude between -180 and 180),
  service_radius_km integer not null default 25 check (service_radius_km between 1 and 250),
  share_exact_location boolean not null default false,
  photo_paths text[] not null default '{}' check (coalesce(array_length(photo_paths, 1), 0) <= 6),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_vehicles_owner_status
  on public.vehicles (owner_id, listing_status, availability_status);

create index if not exists idx_vehicles_discoverable
  on public.vehicles (listing_status, availability_status, category, rental_rate_unit, latitude, longitude)
  where listing_status = 'active';

create index if not exists idx_vehicles_region
  on public.vehicles (state, district, taluk, village)
  where listing_status = 'active';

drop trigger if exists trg_vehicles_updated_at on public.vehicles;
create trigger trg_vehicles_updated_at
  before update on public.vehicles
  for each row
  execute function public.set_updated_at();

-- Prevent vehicle owners from escalating registration_verified or altering owner_id
-- SECURITY INVOKER preserves caller role identity so direct 'authenticated' calls
-- cannot bypass checks as function owner 'postgres'.
create or replace function public.protect_vehicle_privileged_columns()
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

  if tg_op = 'INSERT' then
    new.registration_verified := false;
  else
    if new.owner_id is distinct from old.owner_id then
      raise exception 'Unauthorized: vehicle owner cannot be changed' using errcode = '42501';
    end if;
    if new.registration_verified is distinct from old.registration_verified then
      raise exception 'Unauthorized: vehicle registration verification status cannot be self-modified'
        using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_protect_vehicle_privileged_columns on public.vehicles;
create trigger trg_protect_vehicle_privileged_columns
  before insert or update on public.vehicles
  for each row
  execute function public.protect_vehicle_privileged_columns();

alter table public.vehicles enable row level security;
alter table public.vehicles force row level security;
revoke all on public.vehicles from anon, authenticated;
grant select, insert, update, delete on public.vehicles to authenticated;

drop policy if exists "Owners and permitted readers can view vehicles" on public.vehicles;
create policy "Owners and permitted readers can view vehicles"
  on public.vehicles
  for select
  to authenticated
  using (
    auth.uid() = owner_id
    or public.current_user_is_admin()
  );

drop policy if exists "Active vehicle owners can create own vehicles" on public.vehicles;
create policy "Active vehicle owners can create own vehicles"
  on public.vehicles
  for insert
  to authenticated
  with check (
    auth.uid() = owner_id
    and exists (
      select 1 from public.profiles p
      where p.id = auth.uid()
        and p.role = 'vehicle_owner'
        and p.is_active = true
    )
  );

drop policy if exists "Owning vehicle owners can update own vehicles" on public.vehicles;
create policy "Owning vehicle owners can update own vehicles"
  on public.vehicles
  for update
  to authenticated
  using (auth.uid() = owner_id or public.current_user_is_admin())
  with check (
    (
      auth.uid() = owner_id
      and exists (
        select 1 from public.profiles p
        where p.id = auth.uid()
          and p.role = 'vehicle_owner'
          and p.is_active = true
      )
    )
    or public.current_user_is_admin()
  );

drop policy if exists "Owning vehicle owners can delete draft or inactive vehicles" on public.vehicles;
create policy "Owning vehicle owners can delete draft or inactive vehicles"
  on public.vehicles
  for delete
  to authenticated
  using (
    (auth.uid() = owner_id and listing_status in ('draft', 'paused'))
    or public.current_user_is_admin()
  );

-- 3. Private Vehicle Registration Documents table (NEVER exposed publicly)
create table if not exists public.vehicle_private_documents (
  id uuid primary key default gen_random_uuid(),
  vehicle_id uuid not null references public.vehicles(id) on delete cascade,
  owner_id uuid not null references public.profiles(id) on delete cascade,
  registration_number text check (registration_number is null or char_length(trim(registration_number)) <= 40),
  document_type text not null default 'rc' check (document_type in ('rc', 'insurance', 'permit', 'other')),
  storage_path text not null unique check (
    storage_path not like '%..%'
    and storage_path ~ '^[0-9a-fA-F-]+/.+$'
  ),
  mime_type text not null check (mime_type in ('image/jpeg', 'image/png', 'image/webp', 'application/pdf')),
  file_size_bytes integer not null check (file_size_bytes > 0 and file_size_bytes <= 5242880),
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_vehicle_private_docs_vehicle
  on public.vehicle_private_documents (vehicle_id, owner_id);

alter table public.vehicle_private_documents enable row level security;
alter table public.vehicle_private_documents force row level security;
revoke all on public.vehicle_private_documents from anon, authenticated;
grant select, insert, delete on public.vehicle_private_documents to authenticated;

drop policy if exists "Owners and admins only can access private vehicle documents" on public.vehicle_private_documents;
create policy "Owners and admins only can access private vehicle documents"
  on public.vehicle_private_documents
  for all
  to authenticated
  using (
    (
      auth.uid() = owner_id
      and exists (
        select 1 from public.vehicles v
        where v.id = vehicle_id and v.owner_id = auth.uid()
      )
    )
    or public.current_user_is_admin()
  )
  with check (
    (
      auth.uid() = owner_id
      and exists (
        select 1 from public.vehicles v
        where v.id = vehicle_id and v.owner_id = auth.uid()
      )
    )
    or public.current_user_is_admin()
  );

-- 4. Independent Vehicle Bookings table (separate from work_bookings)
create table if not exists public.vehicle_bookings (
  id uuid primary key default gen_random_uuid(),
  vehicle_id uuid not null references public.vehicles(id) on delete cascade,
  farmer_id uuid not null references public.profiles(id) on delete cascade,
  owner_id uuid not null references public.profiles(id) on delete cascade,
  status public.vehicle_booking_status not null default 'pending',
  start_at timestamptz not null,
  end_at timestamptz not null,
  rental_pricing_type text not null check (rental_pricing_type in ('per_hour', 'per_day', 'per_acre', 'per_trip')),
  agreed_rental_amount numeric(10, 2) not null check (agreed_rental_amount > 0 and agreed_rental_amount <= 5000000),
  rental_terms_snapshot text check (rental_terms_snapshot is null or char_length(trim(rental_terms_snapshot)) <= 1200),
  notes text check (notes is null or char_length(trim(notes)) <= 500),
  accepted_at timestamptz,
  accepted_by uuid references public.profiles(id) on delete set null,
  rejected_at timestamptz,
  rejected_by uuid references public.profiles(id) on delete set null,
  rejection_reason text check (rejection_reason is null or char_length(trim(rejection_reason)) <= 500),
  confirmed_at timestamptz,
  confirmed_by uuid references public.profiles(id) on delete set null,
  started_at timestamptz,
  started_by uuid references public.profiles(id) on delete set null,
  completed_at timestamptz,
  completed_by uuid references public.profiles(id) on delete set null,
  cancelled_at timestamptz,
  cancelled_by uuid references public.profiles(id) on delete set null,
  cancellation_reason text check (cancellation_reason is null or char_length(trim(cancellation_reason)) <= 500),
  disputed_at timestamptz,
  disputed_by uuid references public.profiles(id) on delete set null,
  dispute_reason text check (dispute_reason is null or char_length(trim(dispute_reason)) <= 500),
  status_version integer not null default 1 check (status_version >= 1),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint chk_vehicle_bookings_dates check (end_at > start_at),
  constraint chk_vehicle_bookings_distinct_parties check (farmer_id <> owner_id)
);

create index if not exists idx_vehicle_bookings_vehicle_window
  on public.vehicle_bookings (vehicle_id, status, start_at, end_at);

create index if not exists idx_vehicle_bookings_farmer
  on public.vehicle_bookings (farmer_id, status, start_at desc);

create index if not exists idx_vehicle_bookings_owner
  on public.vehicle_bookings (owner_id, status, start_at desc);

drop trigger if exists trg_vehicle_bookings_updated_at on public.vehicle_bookings;
create trigger trg_vehicle_bookings_updated_at
  before update on public.vehicle_bookings
  for each row
  execute function public.set_updated_at();

-- Conditional GiST overlap exclusion constraint when btree_gist is available
do $overlap_constraint$
begin
  begin
    if exists (select 1 from pg_available_extensions where name = 'btree_gist') then
      create extension if not exists btree_gist with schema extensions;
    end if;
  exception when others then
    null;
  end;

  if exists (select 1 from pg_opclass where opcname = 'gist_uuid_ops')
     and not exists (select 1 from pg_constraint where conname = 'excl_vehicle_bookings_no_overlap') then
    execute $excl$
      alter table public.vehicle_bookings
        add constraint excl_vehicle_bookings_no_overlap
        exclude using gist (
          vehicle_id with =,
          tstzrange(start_at, end_at, '[)') with &&
        )
        where (status in ('confirmed', 'in_progress', 'disputed'))
    $excl$;
  end if;
exception when others then
  raise notice 'Skipping optional GiST exclusion constraint; transactional RPC locks enforce overlap safety.';
end
$overlap_constraint$;

alter table public.vehicle_bookings enable row level security;
alter table public.vehicle_bookings force row level security;
revoke all on public.vehicle_bookings from anon, authenticated;
grant select on public.vehicle_bookings to authenticated;

drop policy if exists "Farmers and vehicle owners can view own vehicle bookings" on public.vehicle_bookings;
create policy "Farmers and vehicle owners can view own vehicle bookings"
  on public.vehicle_bookings
  for select
  to authenticated
  using (
    auth.uid() = farmer_id
    or auth.uid() = owner_id
    or public.current_user_is_admin()
  );

-- 5. Vehicle Booking Events Audit Table
create table if not exists public.vehicle_booking_events (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.vehicle_bookings(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  actor_role public.user_role,
  event_type text not null check (char_length(trim(event_type)) between 2 and 60),
  from_status public.vehicle_booking_status,
  to_status public.vehicle_booking_status not null,
  reason text check (reason is null or char_length(trim(reason)) <= 500),
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_vehicle_booking_events_booking
  on public.vehicle_booking_events (booking_id, created_at desc);

alter table public.vehicle_booking_events enable row level security;
alter table public.vehicle_booking_events force row level security;
revoke all on public.vehicle_booking_events from anon, authenticated;
grant select on public.vehicle_booking_events to authenticated;

drop policy if exists "Vehicle booking participants can view booking events" on public.vehicle_booking_events;
create policy "Vehicle booking participants can view booking events"
  on public.vehicle_booking_events
  for select
  to authenticated
  using (
    public.current_user_is_admin()
    or exists (
      select 1 from public.vehicle_bookings vb
      where vb.id = booking_id
        and (vb.farmer_id = auth.uid() or vb.owner_id = auth.uid())
    )
  );

-- 6. Extend Notifications with optional vehicle references
alter table public.notifications
  add column if not exists vehicle_booking_id uuid references public.vehicle_bookings(id) on delete cascade,
  add column if not exists vehicle_id uuid references public.vehicles(id) on delete cascade;

create or replace function public.emit_vehicle_booking_notification(
  target_recipient_id uuid,
  target_actor_id uuid,
  target_vehicle_booking_id uuid,
  target_vehicle_id uuid,
  target_event_type text,
  target_title text,
  target_body text,
  target_dedupe_key text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if target_recipient_id is null then
    return;
  end if;

  insert into public.notifications (
    recipient_id,
    actor_id,
    vehicle_booking_id,
    vehicle_id,
    event_type,
    title,
    body,
    dedupe_key
  )
  values (
    target_recipient_id,
    target_actor_id,
    target_vehicle_booking_id,
    target_vehicle_id,
    target_event_type,
    left(trim(target_title), 160),
    left(trim(target_body), 500),
    nullif(trim(coalesce(target_dedupe_key, '')), '')
  )
  on conflict (recipient_id, dedupe_key)
  where dedupe_key is not null
  do nothing;
end;
$$;

revoke all on function public.emit_vehicle_booking_notification(
  uuid, uuid, uuid, uuid, text, text, text, text
) from public, anon, authenticated;

-- 7. Conditional PostGIS spatial index & privacy-safe vehicle discovery RPC
do $vehicle_spatial$
declare
  postgis_schema text;
begin
  select n.nspname
  into postgis_schema
  from pg_type t
  join pg_namespace n on n.oid = t.typnamespace
  where t.typname = 'geography'
    and n.nspname in ('extensions', 'public')
  order by case when n.nspname = 'extensions' then 0 else 1 end
  limit 1;

  if postgis_schema is not null then
    execute format(
      'alter table public.vehicles add column if not exists location_geog %I.geography(Point, 4326)',
      postgis_schema
    );

    execute format($sync_v$
      create or replace function public.sync_vehicle_location_geog()
      returns trigger
      language plpgsql
      set search_path = public, %I
      as $trg$
      begin
        new.location_geog := st_setsrid(st_makepoint(new.longitude, new.latitude), 4326)::geography;
        return new;
      end;
      $trg$;
    $sync_v$, postgis_schema);

    execute 'drop trigger if exists trg_vehicles_sync_location_geog on public.vehicles';
    execute '
      create trigger trg_vehicles_sync_location_geog
        before insert or update of latitude, longitude on public.vehicles
        for each row
        execute function public.sync_vehicle_location_geog()
    ';

    execute 'create index if not exists idx_vehicles_location_geog on public.vehicles using gist (location_geog)';

    execute format($veh_rpc_postgis$
      create or replace function public.search_nearby_vehicles(
        center_lat double precision,
        center_lng double precision,
        radius_km double precision default 25,
        filter_categories public.vehicle_category[] default null,
        filter_price_unit text default null,
        filter_availability text default null,
        filter_verified_only boolean default false,
        filter_state text default null,
        filter_district text default null,
        filter_taluk text default null,
        filter_village text default null,
        limit_count integer default 12,
        offset_count integer default 0
      )
      returns table (
        id uuid,
        owner_id uuid,
        owner_name text,
        owner_verified boolean,
        business_name text,
        category public.vehicle_category,
        title text,
        brand text,
        model text,
        description text,
        manufacturing_year integer,
        capacity_specs text,
        rental_rate_amount numeric,
        rental_rate_unit text,
        minimum_rental_hours integer,
        includes_operator boolean,
        includes_fuel boolean,
        availability_status text,
        listing_status public.vehicle_listing_status,
        registration_verified boolean,
        state text,
        district text,
        taluk text,
        village text,
        location_label text,
        approx_latitude double precision,
        approx_longitude double precision,
        approx_distance_km double precision,
        photo_paths text[],
        total_count bigint
      )
      language plpgsql
      stable
      security definer
      set search_path = public, %I
      as $body$
      declare
        caller_id uuid := auth.uid();
        caller_allowed boolean := false;
        clamped_radius_m double precision;
        clamped_limit integer;
        clamped_offset integer;
        search_point geography;
      begin
        if caller_id is null then
          raise exception 'Authentication required for vehicle discovery' using errcode = '42501';
        end if;

        select exists (
          select 1 from public.profiles caller
          where caller.id = caller_id
            and caller.is_active = true
            and caller.role in ('farmer', 'admin')
        ) into caller_allowed;

        if not caller_allowed then
          raise exception 'Unauthorized: only active farmers or admins can browse vehicles'
            using errcode = '42501';
        end if;

        if center_lat is null or center_lng is null or center_lat < -90 or center_lat > 90 or center_lng < -180 or center_lng > 180 then
          raise exception 'Invalid center coordinates' using errcode = '22023';
        end if;

        clamped_radius_m := least(greatest(coalesce(radius_km, 25), 1), 250) * 1000.0;
        clamped_limit := least(greatest(coalesce(limit_count, 12), 1), 50);
        clamped_offset := greatest(coalesce(offset_count, 0), 0);
        search_point := st_setsrid(st_makepoint(center_lng, center_lat), 4326)::geography;

        return query
        with matching as (
          select
            v.id,
            v.owner_id,
            op.full_name as owner_name,
            op.role_verified as owner_verified,
            vop.business_name,
            v.category,
            v.title,
            v.brand,
            v.model,
            v.description,
            v.manufacturing_year,
            v.capacity_specs,
            v.rental_rate_amount,
            v.rental_rate_unit,
            v.minimum_rental_hours,
            v.includes_operator,
            v.includes_fuel,
            v.availability_status,
            v.listing_status,
            v.registration_verified,
            v.state,
            v.district,
            v.taluk,
            v.village,
            v.location_label,
            greatest(-89.9, least(89.9,
              round((v.latitude / 0.015)::numeric, 0)::double precision * 0.015
              + (((hashtext(v.id::text) %% 7) - 3)::double precision * 0.001)
            )) as approx_latitude,
            greatest(-179.9, least(179.9,
              round((v.longitude / 0.015)::numeric, 0)::double precision * 0.015
              + ((((hashtext(v.id::text || ':lng')) %% 7) - 3)::double precision * 0.001)
            )) as approx_longitude,
            st_distance(v.location_geog, search_point) / 1000.0 as raw_distance_km,
            v.photo_paths
          from public.vehicles v
          join public.profiles op on op.id = v.owner_id
          left join public.vehicle_owner_profiles vop on vop.user_id = v.owner_id
          where v.listing_status = 'active'
            and op.is_active = true
            and v.availability_status <> 'unavailable'
            and st_dwithin(v.location_geog, search_point, clamped_radius_m)
            and (
              filter_categories is null
              or cardinality(filter_categories) = 0
              or v.category = any(filter_categories)
            )
            and (filter_price_unit is null or v.rental_rate_unit = filter_price_unit)
            and (filter_availability is null or v.availability_status = filter_availability)
            and (not coalesce(filter_verified_only, false) or v.registration_verified = true)
            and (filter_state is null or lower(coalesce(v.state, '')) = lower(trim(filter_state)))
            and (filter_district is null or lower(coalesce(v.district, '')) = lower(trim(filter_district)))
            and (filter_taluk is null or lower(coalesce(v.taluk, '')) = lower(trim(filter_taluk)))
            and (filter_village is null or lower(coalesce(v.village, '')) = lower(trim(filter_village)))
        )
        select
          m.id,
          m.owner_id,
          m.owner_name,
          m.owner_verified,
          m.business_name,
          m.category,
          m.title,
          m.brand,
          m.model,
          m.description,
          m.manufacturing_year,
          m.capacity_specs,
          m.rental_rate_amount,
          m.rental_rate_unit,
          m.minimum_rental_hours,
          m.includes_operator,
          m.includes_fuel,
          m.availability_status,
          m.listing_status,
          m.registration_verified,
          m.state,
          m.district,
          m.taluk,
          m.village,
          m.location_label,
          m.approx_latitude,
          m.approx_longitude,
          greatest(0.5, (round((m.raw_distance_km * 2.0)::numeric, 0) / 2.0))::double precision as approx_distance_km,
          m.photo_paths,
          count(*) over() as total_count
        from matching m
        order by m.raw_distance_km asc, m.rental_rate_amount asc, m.id asc
        limit clamped_limit
        offset clamped_offset;
      end;
      $body$;
    $veh_rpc_postgis$, postgis_schema);
  else
    execute $veh_rpc_haversine$
      create or replace function public.search_nearby_vehicles(
        center_lat double precision,
        center_lng double precision,
        radius_km double precision default 25,
        filter_categories public.vehicle_category[] default null,
        filter_price_unit text default null,
        filter_availability text default null,
        filter_verified_only boolean default false,
        filter_state text default null,
        filter_district text default null,
        filter_taluk text default null,
        filter_village text default null,
        limit_count integer default 12,
        offset_count integer default 0
      )
      returns table (
        id uuid,
        owner_id uuid,
        owner_name text,
        owner_verified boolean,
        business_name text,
        category public.vehicle_category,
        title text,
        brand text,
        model text,
        description text,
        manufacturing_year integer,
        capacity_specs text,
        rental_rate_amount numeric,
        rental_rate_unit text,
        minimum_rental_hours integer,
        includes_operator boolean,
        includes_fuel boolean,
        availability_status text,
        listing_status public.vehicle_listing_status,
        registration_verified boolean,
        state text,
        district text,
        taluk text,
        village text,
        location_label text,
        approx_latitude double precision,
        approx_longitude double precision,
        approx_distance_km double precision,
        photo_paths text[],
        total_count bigint
      )
      language plpgsql
      stable
      security definer
      set search_path = public
      as $body$
      declare
        caller_id uuid := auth.uid();
        caller_allowed boolean := false;
        clamped_radius_km double precision;
        clamped_limit integer;
        clamped_offset integer;
        lat_delta double precision;
        lng_delta double precision;
      begin
        if caller_id is null then
          raise exception 'Authentication required for vehicle discovery' using errcode = '42501';
        end if;

        select exists (
          select 1 from public.profiles caller
          where caller.id = caller_id
            and caller.is_active = true
            and caller.role in ('farmer', 'admin')
        ) into caller_allowed;

        if not caller_allowed then
          raise exception 'Unauthorized: only active farmers or admins can browse vehicles'
            using errcode = '42501';
        end if;

        if center_lat is null or center_lng is null or center_lat < -90 or center_lat > 90 or center_lng < -180 or center_lng > 180 then
          raise exception 'Invalid center coordinates' using errcode = '22023';
        end if;

        clamped_radius_km := least(greatest(coalesce(radius_km, 25), 1), 250);
        clamped_limit := least(greatest(coalesce(limit_count, 12), 1), 50);
        clamped_offset := greatest(coalesce(offset_count, 0), 0);
        lat_delta := clamped_radius_km / 111.045;
        lng_delta := clamped_radius_km / greatest(111.045 * cos(radians(center_lat)), 0.01);

        return query
        with candidates as (
          select
            v.id,
            v.owner_id,
            op.full_name as owner_name,
            op.role_verified as owner_verified,
            vop.business_name,
            v.category,
            v.title,
            v.brand,
            v.model,
            v.description,
            v.manufacturing_year,
            v.capacity_specs,
            v.rental_rate_amount,
            v.rental_rate_unit,
            v.minimum_rental_hours,
            v.includes_operator,
            v.includes_fuel,
            v.availability_status,
            v.listing_status,
            v.registration_verified,
            v.state,
            v.district,
            v.taluk,
            v.village,
            v.location_label,
            greatest(-89.9, least(89.9,
              round((v.latitude / 0.015)::numeric, 0)::double precision * 0.015
              + (((hashtext(v.id::text) %% 7) - 3)::double precision * 0.001)
            )) as approx_latitude,
            greatest(-179.9, least(179.9,
              round((v.longitude / 0.015)::numeric, 0)::double precision * 0.015
              + ((((hashtext(v.id::text || ':lng')) %% 7) - 3)::double precision * 0.001)
            )) as approx_longitude,
            (
              6371.0 * 2.0 * asin(
                least(1.0, sqrt(
                  power(sin(radians((v.latitude - center_lat) / 2.0)), 2)
                  + cos(radians(center_lat)) * cos(radians(v.latitude))
                  * power(sin(radians((v.longitude - center_lng) / 2.0)), 2)
                ))
              )
            ) as raw_distance_km,
            v.photo_paths
          from public.vehicles v
          join public.profiles op on op.id = v.owner_id
          left join public.vehicle_owner_profiles vop on vop.user_id = v.owner_id
          where v.listing_status = 'active'
            and op.is_active = true
            and v.availability_status <> 'unavailable'
            and v.latitude between (center_lat - lat_delta) and (center_lat + lat_delta)
            and v.longitude between (center_lng - lng_delta) and (center_lng + lng_delta)
            and (
              filter_categories is null
              or cardinality(filter_categories) = 0
              or v.category = any(filter_categories)
            )
            and (filter_price_unit is null or v.rental_rate_unit = filter_price_unit)
            and (filter_availability is null or v.availability_status = filter_availability)
            and (not coalesce(filter_verified_only, false) or v.registration_verified = true)
            and (filter_state is null or lower(coalesce(v.state, '')) = lower(trim(filter_state)))
            and (filter_district is null or lower(coalesce(v.district, '')) = lower(trim(filter_district)))
            and (filter_taluk is null or lower(coalesce(v.taluk, '')) = lower(trim(filter_taluk)))
            and (filter_village is null or lower(coalesce(v.village, '')) = lower(trim(filter_village)))
        )
        select
          c.id,
          c.owner_id,
          c.owner_name,
          c.owner_verified,
          c.business_name,
          c.category,
          c.title,
          c.brand,
          c.model,
          c.description,
          c.manufacturing_year,
          c.capacity_specs,
          c.rental_rate_amount,
          c.rental_rate_unit,
          c.minimum_rental_hours,
          c.includes_operator,
          c.includes_fuel,
          c.availability_status,
          c.listing_status,
          c.registration_verified,
          c.state,
          c.district,
          c.taluk,
          c.village,
          c.location_label,
          c.approx_latitude,
          c.approx_longitude,
          greatest(0.5, (round((c.raw_distance_km * 2.0)::numeric, 0) / 2.0))::double precision as approx_distance_km,
          c.photo_paths,
          count(*) over() as total_count
        from candidates c
        where c.raw_distance_km <= clamped_radius_km
        order by c.raw_distance_km asc, c.rental_rate_amount asc, c.id asc
        limit clamped_limit
        offset clamped_offset;
      end;
      $body$;
    $veh_rpc_haversine$;
  end if;
end
$vehicle_spatial$;

revoke all on function public.search_nearby_vehicles(
  double precision, double precision, double precision,
  public.vehicle_category[], text, text, boolean,
  text, text, text, text, integer, integer
) from public, anon;
grant execute on function public.search_nearby_vehicles(
  double precision, double precision, double precision,
  public.vehicle_category[], text, text, boolean,
  text, text, text, text, integer, integer
) to authenticated;

-- 8. Privacy-safe Vehicle Detail Accessor (NEVER returns private registration documents)
create or replace function public.get_vehicle_detail(target_vehicle_id uuid)
returns table (
  id uuid,
  owner_id uuid,
  owner_name text,
  owner_verified boolean,
  business_name text,
  category public.vehicle_category,
  title text,
  brand text,
  model text,
  description text,
  manufacturing_year integer,
  capacity_specs text,
  rental_rate_amount numeric,
  rental_rate_unit text,
  minimum_rental_hours integer,
  includes_operator boolean,
  includes_fuel boolean,
  availability_status text,
  listing_status public.vehicle_listing_status,
  registration_verified boolean,
  state text,
  district text,
  taluk text,
  village text,
  location_label text,
  approx_latitude double precision,
  approx_longitude double precision,
  exact_latitude double precision,
  exact_longitude double precision,
  location_is_exact boolean,
  service_radius_km integer,
  photo_paths text[],
  created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  caller_id uuid := auth.uid();
  is_admin boolean := public.current_user_is_admin();
  veh public.vehicles%rowtype;
  can_see_exact boolean := false;
begin
  if caller_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  select * into veh from public.vehicles v where v.id = target_vehicle_id;
  if not found then
    return;
  end if;

  if veh.owner_id <> caller_id and not is_admin then
    if veh.listing_status <> 'active' and not exists (
      select 1 from public.vehicle_bookings vb
      where vb.vehicle_id = veh.id and vb.farmer_id = caller_id
    ) then
      return;
    end if;
  end if;

  can_see_exact := (
    veh.owner_id = caller_id
    or is_admin
    or (
      veh.share_exact_location = true
      and exists (
        select 1 from public.vehicle_bookings vb
        where vb.vehicle_id = veh.id
          and vb.farmer_id = caller_id
          and vb.status in ('confirmed', 'in_progress', 'disputed')
      )
    )
  );

  return query
  select
    veh.id,
    veh.owner_id,
    op.full_name as owner_name,
    op.role_verified as owner_verified,
    vop.business_name,
    veh.category,
    veh.title,
    veh.brand,
    veh.model,
    veh.description,
    veh.manufacturing_year,
    veh.capacity_specs,
    veh.rental_rate_amount,
    veh.rental_rate_unit,
    veh.minimum_rental_hours,
    veh.includes_operator,
    veh.includes_fuel,
    veh.availability_status,
    veh.listing_status,
    veh.registration_verified,
    veh.state,
    veh.district,
    veh.taluk,
    veh.village,
    veh.location_label,
    greatest(-89.9, least(89.9,
      round((veh.latitude / 0.015)::numeric, 0)::double precision * 0.015
      + (((hashtext(veh.id::text) % 7) - 3)::double precision * 0.001)
    )) as approx_latitude,
    greatest(-179.9, least(179.9,
      round((veh.longitude / 0.015)::numeric, 0)::double precision * 0.015
      + ((((hashtext(veh.id::text || ':lng')) % 7) - 3)::double precision * 0.001)
    )) as approx_longitude,
    case when can_see_exact then veh.latitude else null end as exact_latitude,
    case when can_see_exact then veh.longitude else null end as exact_longitude,
    can_see_exact as location_is_exact,
    veh.service_radius_km,
    veh.photo_paths,
    veh.created_at
  from public.profiles op
  left join public.vehicle_owner_profiles vop on vop.user_id = op.id
  where op.id = veh.owner_id;
end;
$$;

revoke all on function public.get_vehicle_detail(uuid) from public, anon;
grant execute on function public.get_vehicle_detail(uuid) to authenticated;

-- 9. Atomic Vehicle Booking RPCs (Overlap Prevention & Server State Machine)
create or replace function public.request_vehicle_booking(
  target_vehicle_id uuid,
  requested_start_at timestamptz,
  requested_end_at timestamptz,
  agreed_amount_override numeric default null,
  booking_notes text default null
)
returns public.vehicle_bookings
language plpgsql
security definer
set search_path = public
as $$
declare
  caller_id uuid := auth.uid();
  caller_role public.user_role;
  caller_active boolean := false;
  veh public.vehicles%rowtype;
  created_booking public.vehicle_bookings%rowtype;
  effective_amount numeric;
  terms_text text;
  clean_notes text := nullif(trim(coalesce(booking_notes, '')), '');
begin
  if caller_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  select role, is_active into caller_role, caller_active
  from public.profiles where id = caller_id;

  if not found or not caller_active or caller_role not in ('farmer', 'admin') then
    raise exception 'Unauthorized: only active farmer accounts can request vehicle rentals'
      using errcode = '42501';
  end if;

  if requested_start_at is null or requested_end_at is null or requested_end_at <= requested_start_at then
    raise exception 'End date/time must be strictly after start date/time' using errcode = '22023';
  end if;

  -- Lock parent vehicle row first to serialize concurrent overlap checks
  select * into veh
  from public.vehicles
  where id = target_vehicle_id
  for update;

  if not found then
    raise exception 'Vehicle listing not found' using errcode = 'P0002';
  end if;

  if veh.owner_id = caller_id then
    raise exception 'Vehicle owners cannot request rentals for their own vehicles'
      using errcode = '22023';
  end if;

  if veh.listing_status <> 'active' or veh.availability_status = 'unavailable' then
    raise exception 'Vehicle is not currently open for rental bookings'
      using errcode = '22023';
  end if;

  if exists (
    select 1 from public.vehicle_bookings vb
    where vb.vehicle_id = veh.id
      and vb.status in ('confirmed', 'in_progress', 'disputed')
      and tstzrange(vb.start_at, vb.end_at, '[)') && tstzrange(requested_start_at, requested_end_at, '[)')
  ) then
    raise exception 'Overlap conflict: vehicle is already booked during this time window'
      using errcode = '23P01';
  end if;

  effective_amount := coalesce(agreed_amount_override, veh.rental_rate_amount);
  if effective_amount is null or effective_amount <= 0 or effective_amount > 5000000 then
    raise exception 'Invalid rental amount' using errcode = '22023';
  end if;

  terms_text := left(
    concat_ws(
      '; ',
      format('%s %s (%s)', veh.brand, veh.model, veh.category),
      format('Rate: %s %s', effective_amount, veh.rental_rate_unit),
      format('Min hours: %s', veh.minimum_rental_hours),
      case when veh.includes_operator then 'Operator included' else 'Operator not included' end,
      case when veh.includes_fuel then 'Fuel included' else 'Fuel not included' end,
      clean_notes
    ),
    1200
  );

  insert into public.vehicle_bookings (
    vehicle_id,
    farmer_id,
    owner_id,
    status,
    start_at,
    end_at,
    rental_pricing_type,
    agreed_rental_amount,
    rental_terms_snapshot,
    notes,
    status_version
  )
  values (
    veh.id,
    caller_id,
    veh.owner_id,
    'pending',
    requested_start_at,
    requested_end_at,
    veh.rental_rate_unit,
    round(effective_amount, 2),
    terms_text,
    clean_notes,
    1
  )
  returning * into created_booking;

  insert into public.vehicle_booking_events (
    booking_id, actor_id, actor_role, event_type, from_status, to_status, reason
  )
  values (
    created_booking.id, caller_id, caller_role, 'requested', null, 'pending', clean_notes
  );

  perform public.emit_vehicle_booking_notification(
    created_booking.owner_id,
    caller_id,
    created_booking.id,
    created_booking.vehicle_id,
    'vehicle_booking_requested',
    'New vehicle rental request',
    format('New rental request for "%s" (%s).', veh.title, to_char(requested_start_at at time zone 'UTC', 'YYYY-MM-DD HH24:MI')),
    format('vehicle_booking:%s:requested:v1', created_booking.id)
  );

  return created_booking;
end;
$$;

revoke all on function public.request_vehicle_booking(uuid, timestamptz, timestamptz, numeric, text) from public, anon;
grant execute on function public.request_vehicle_booking(uuid, timestamptz, timestamptz, numeric, text) to authenticated;

create or replace function public.transition_vehicle_booking_status(
  target_booking_id uuid,
  booking_action text,
  action_reason text default null,
  expected_status public.vehicle_booking_status default null
)
returns public.vehicle_bookings
language plpgsql
security definer
set search_path = public
as $$
declare
  caller_id uuid := auth.uid();
  caller_role public.user_role;
  caller_active boolean := false;
  v_vehicle_id uuid;
  veh public.vehicles%rowtype;
  vb public.vehicle_bookings%rowtype;
  updated_vb public.vehicle_bookings%rowtype;
  is_farmer boolean := false;
  is_owner boolean := false;
  is_admin boolean := public.current_user_is_admin();
  clean_reason text := nullif(trim(coalesce(action_reason, '')), '');
  next_status public.vehicle_booking_status;
  new_version integer;
  event_label text;
  notif_title_farmer text;
  notif_body_farmer text;
  notif_title_owner text;
  notif_body_owner text;
begin
  if caller_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  select role, is_active into caller_role, caller_active
  from public.profiles where id = caller_id;

  if not found or not caller_active then
    raise exception 'Account inactive or unavailable' using errcode = '42501';
  end if;

  select vehicle_id into v_vehicle_id from public.vehicle_bookings where id = target_booking_id;
  if not found then
    raise exception 'Vehicle booking not found' using errcode = 'P0002';
  end if;

  -- Lock parent vehicle first to guarantee deadlock-free serialization of overlapping confirmations
  select * into veh from public.vehicles where id = v_vehicle_id for update;
  select * into vb from public.vehicle_bookings where id = target_booking_id for update;

  is_farmer := (vb.farmer_id = caller_id);
  is_owner := (vb.owner_id = caller_id);

  if not is_farmer and not is_owner and not is_admin then
    raise exception 'Unauthorized: only booking participants can manage this rental booking'
      using errcode = '42501';
  end if;

  if expected_status is not null and vb.status <> expected_status then
    raise exception 'Conflict: booking status changed concurrently to %', vb.status
      using errcode = '40001';
  end if;

  if booking_action = 'accept' then
    if not is_owner and not is_admin then
      raise exception 'Unauthorized: only the vehicle owner can accept rental requests' using errcode = '42501';
    end if;
    if vb.status <> 'pending' then
      raise exception 'Conflict: only pending requests can be accepted (current: %)', vb.status using errcode = '40001';
    end if;
    if exists (
      select 1 from public.vehicle_bookings other_b
      where other_b.vehicle_id = vb.vehicle_id
        and other_b.id <> vb.id
        and other_b.status in ('confirmed', 'in_progress', 'disputed')
        and tstzrange(other_b.start_at, other_b.end_at, '[)') && tstzrange(vb.start_at, vb.end_at, '[)')
    ) then
      raise exception 'Overlap conflict: another confirmed booking occupies this window'
        using errcode = '23P01';
    end if;

    next_status := 'accepted';
    new_version := vb.status_version + 1;
    update public.vehicle_bookings
    set
      status = next_status,
      accepted_at = timezone('utc', now()),
      accepted_by = caller_id,
      status_version = new_version
    where id = vb.id
    returning * into updated_vb;

    event_label := 'accepted';
    notif_title_farmer := 'Rental request accepted';
    notif_body_farmer := format('Owner accepted your rental for "%s". Confirm the booking to lock the slot.', veh.title);
    notif_title_owner := 'Rental request accepted';
    notif_body_owner := format('You accepted the rental request for "%s".', veh.title);

  elsif booking_action = 'reject' then
    if not is_owner and not is_admin then
      raise exception 'Unauthorized: only the vehicle owner can reject rental requests' using errcode = '42501';
    end if;
    if vb.status <> 'pending' then
      raise exception 'Conflict: only pending requests can be rejected (current: %)', vb.status using errcode = '40001';
    end if;
    if clean_reason is null or char_length(clean_reason) < 5 then
      raise exception 'Rejection reason must be at least 5 characters' using errcode = '22023';
    end if;

    next_status := 'rejected';
    new_version := vb.status_version + 1;
    update public.vehicle_bookings
    set
      status = next_status,
      rejected_at = timezone('utc', now()),
      rejected_by = caller_id,
      rejection_reason = clean_reason,
      status_version = new_version
    where id = vb.id
    returning * into updated_vb;

    event_label := 'rejected';
    notif_title_farmer := 'Rental request rejected';
    notif_body_farmer := format('Owner declined your rental request for "%s": %s', veh.title, clean_reason);
    notif_title_owner := 'Rental request rejected';
    notif_body_owner := format('You rejected the rental request for "%s".', veh.title);

  elsif booking_action = 'confirm' then
    if not is_farmer and not is_admin then
      raise exception 'Unauthorized: only the requesting farmer confirms an accepted rental' using errcode = '42501';
    end if;
    if vb.status <> 'accepted' then
      raise exception 'Conflict: booking must be accepted before confirming (current: %)', vb.status using errcode = '40001';
    end if;
    if exists (
      select 1 from public.vehicle_bookings other_b
      where other_b.vehicle_id = vb.vehicle_id
        and other_b.id <> vb.id
        and other_b.status in ('confirmed', 'in_progress', 'disputed')
        and tstzrange(other_b.start_at, other_b.end_at, '[)') && tstzrange(vb.start_at, vb.end_at, '[)')
    ) then
      raise exception 'Overlap conflict: another confirmed booking occupies this time window'
        using errcode = '23P01';
    end if;

    next_status := 'confirmed';
    new_version := vb.status_version + 1;
    update public.vehicle_bookings
    set
      status = next_status,
      confirmed_at = timezone('utc', now()),
      confirmed_by = caller_id,
      status_version = new_version
    where id = vb.id
    returning * into updated_vb;

    event_label := 'confirmed';
    notif_title_farmer := 'Rental booking confirmed';
    notif_body_farmer := format('Your vehicle rental for "%s" is confirmed.', veh.title);
    notif_title_owner := 'Farmer confirmed rental booking';
    notif_body_owner := format('Farmer confirmed rental slot for "%s".', veh.title);

  elsif booking_action = 'start' then
    if not is_owner and not is_admin then
      raise exception 'Unauthorized: only the vehicle owner can start the rental' using errcode = '42501';
    end if;
    if vb.status <> 'confirmed' then
      raise exception 'Conflict: only confirmed bookings can start (current: %)', vb.status using errcode = '40001';
    end if;

    next_status := 'in_progress';
    new_version := vb.status_version + 1;
    update public.vehicle_bookings
    set
      status = next_status,
      started_at = timezone('utc', now()),
      started_by = caller_id,
      status_version = new_version
    where id = vb.id
    returning * into updated_vb;

    update public.vehicles set availability_status = 'booked' where id = veh.id;

    event_label := 'started';
    notif_title_farmer := 'Vehicle rental started';
    notif_body_farmer := format('Rental for "%s" is now in progress.', veh.title);
    notif_title_owner := 'Vehicle rental started';
    notif_body_owner := format('Rental for "%s" marked as in progress.', veh.title);

  elsif booking_action = 'complete' then
    if vb.status <> 'in_progress' then
      raise exception 'Conflict: only in-progress rentals can be marked completed (current: %)', vb.status using errcode = '40001';
    end if;

    next_status := 'completed';
    new_version := vb.status_version + 1;
    update public.vehicle_bookings
    set
      status = next_status,
      completed_at = timezone('utc', now()),
      completed_by = caller_id,
      status_version = new_version
    where id = vb.id
    returning * into updated_vb;

    update public.vehicles
    set availability_status = 'available'
    where id = veh.id and availability_status = 'booked';

    event_label := 'completed';
    notif_title_farmer := 'Vehicle rental completed';
    notif_body_farmer := format('Rental for "%s" has been completed.', veh.title);
    notif_title_owner := 'Vehicle rental completed';
    notif_body_owner := format('Rental for "%s" has been completed.', veh.title);

  elsif booking_action = 'cancel' then
    if is_farmer and not is_owner and not is_admin then
      if vb.status not in ('pending', 'accepted', 'confirmed') then
        raise exception 'Conflict: cannot cancel rental once in status %', vb.status using errcode = '40001';
      end if;
    elsif is_owner or is_admin then
      if vb.status not in ('pending', 'accepted', 'confirmed', 'in_progress') then
        raise exception 'Conflict: cannot cancel rental in status %', vb.status using errcode = '40001';
      end if;
    end if;

    if clean_reason is null or char_length(clean_reason) < 5 then
      raise exception 'Cancellation reason must be at least 5 characters' using errcode = '22023';
    end if;

    next_status := 'cancelled';
    new_version := vb.status_version + 1;
    update public.vehicle_bookings
    set
      status = next_status,
      cancelled_at = timezone('utc', now()),
      cancelled_by = caller_id,
      cancellation_reason = clean_reason,
      status_version = new_version
    where id = vb.id
    returning * into updated_vb;

    update public.vehicles
    set availability_status = 'available'
    where id = veh.id and availability_status = 'booked';

    event_label := 'cancelled';
    notif_title_farmer := 'Vehicle rental cancelled';
    notif_body_farmer := format('Rental for "%s" was cancelled: %s', veh.title, clean_reason);
    notif_title_owner := 'Vehicle rental cancelled';
    notif_body_owner := format('Rental for "%s" was cancelled: %s', veh.title, clean_reason);

  elsif booking_action = 'dispute' then
    if vb.status not in ('confirmed', 'in_progress', 'completed') then
      raise exception 'Conflict: disputes require confirmed, in-progress, or completed booking (current: %)', vb.status
        using errcode = '40001';
    end if;
    if clean_reason is null or char_length(clean_reason) < 10 then
      raise exception 'Dispute reason must be at least 10 characters' using errcode = '22023';
    end if;

    next_status := 'disputed';
    new_version := vb.status_version + 1;
    update public.vehicle_bookings
    set
      status = next_status,
      disputed_at = timezone('utc', now()),
      disputed_by = caller_id,
      dispute_reason = clean_reason,
      status_version = new_version
    where id = vb.id
    returning * into updated_vb;

    event_label := 'disputed';
    notif_title_farmer := 'Vehicle booking dispute raised';
    notif_body_farmer := format('A dispute was raised for "%s": %s', veh.title, clean_reason);
    notif_title_owner := 'Vehicle booking dispute raised';
    notif_body_owner := format('A dispute was raised for "%s": %s', veh.title, clean_reason);

  elsif booking_action in ('resolve_complete', 'resolve_cancel') then
    if not is_admin then
      raise exception 'Unauthorized: only admins can resolve disputes' using errcode = '42501';
    end if;
    if vb.status <> 'disputed' then
      raise exception 'Conflict: booking is not disputed' using errcode = '40001';
    end if;

    next_status := case
      when booking_action = 'resolve_complete' then 'completed'::public.vehicle_booking_status
      else 'cancelled'::public.vehicle_booking_status
    end;
    new_version := vb.status_version + 1;

    update public.vehicle_bookings
    set
      status = next_status,
      completed_at = case when next_status = 'completed' then coalesce(completed_at, timezone('utc', now())) else completed_at end,
      completed_by = case when next_status = 'completed' then caller_id else completed_by end,
      cancelled_at = case when next_status = 'cancelled' then coalesce(cancelled_at, timezone('utc', now())) else cancelled_at end,
      cancelled_by = case when next_status = 'cancelled' then caller_id else cancelled_by end,
      cancellation_reason = case when next_status = 'cancelled' then coalesce(clean_reason, dispute_reason, 'Resolved as cancelled') else cancellation_reason end,
      status_version = new_version
    where id = vb.id
    returning * into updated_vb;

    event_label := 'resolved';
    notif_title_farmer := 'Vehicle booking dispute resolved';
    notif_body_farmer := format('Dispute for "%s" resolved as %s.', veh.title, next_status);
    notif_title_owner := 'Vehicle booking dispute resolved';
    notif_body_owner := format('Dispute for "%s" resolved as %s.', veh.title, next_status);
  else
    raise exception 'Unsupported vehicle booking action: %', booking_action using errcode = '22023';
  end if;

  insert into public.vehicle_booking_events (
    booking_id, actor_id, actor_role, event_type, from_status, to_status, reason
  )
  values (
    updated_vb.id, caller_id, caller_role, event_label, vb.status, updated_vb.status, clean_reason
  );

  perform public.emit_vehicle_booking_notification(
    updated_vb.farmer_id,
    caller_id,
    updated_vb.id,
    updated_vb.vehicle_id,
    'vehicle_booking_' || event_label,
    notif_title_farmer,
    notif_body_farmer,
    format('vehicle_booking:%s:event:%s:v%s', updated_vb.id, event_label, new_version)
  );

  perform public.emit_vehicle_booking_notification(
    updated_vb.owner_id,
    caller_id,
    updated_vb.id,
    updated_vb.vehicle_id,
    'vehicle_booking_' || event_label,
    notif_title_owner,
    notif_body_owner,
    format('vehicle_booking:%s:event:%s:v%s', updated_vb.id, event_label, new_version)
  );

  return updated_vb;
end;
$$;

revoke all on function public.transition_vehicle_booking_status(
  uuid, text, text, public.vehicle_booking_status
) from public, anon;
grant execute on function public.transition_vehicle_booking_status(
  uuid, text, text, public.vehicle_booking_status
) to authenticated;

create or replace function public.get_my_vehicle_bookings(
  filter_bucket text default 'all'
)
returns table (
  id uuid,
  vehicle_id uuid,
  farmer_id uuid,
  owner_id uuid,
  status public.vehicle_booking_status,
  start_at timestamptz,
  end_at timestamptz,
  rental_pricing_type text,
  agreed_rental_amount numeric,
  rental_terms_snapshot text,
  notes text,
  accepted_at timestamptz,
  rejected_at timestamptz,
  rejection_reason text,
  confirmed_at timestamptz,
  started_at timestamptz,
  completed_at timestamptz,
  cancelled_at timestamptz,
  cancellation_reason text,
  disputed_at timestamptz,
  dispute_reason text,
  status_version integer,
  created_at timestamptz,
  updated_at timestamptz,
  vehicle_title text,
  vehicle_category public.vehicle_category,
  vehicle_brand text,
  vehicle_model text,
  vehicle_district text,
  vehicle_taluk text,
  vehicle_village text,
  counterpart_id uuid,
  counterpart_name text,
  counterpart_role public.user_role,
  counterpart_verified boolean,
  counterpart_district text,
  counterpart_taluk text,
  counterpart_phone text
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  caller_id uuid := auth.uid();
  caller_role public.user_role;
  caller_active boolean := false;
begin
  if caller_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  select role, is_active into caller_role, caller_active
  from public.profiles where id = caller_id;

  if not found or not caller_active or caller_role not in ('farmer', 'vehicle_owner', 'admin') then
    raise exception 'Unauthorized: only farmer, vehicle_owner, or admin accounts can view vehicle bookings'
      using errcode = '42501';
  end if;

  return query
  select
    vb.id,
    vb.vehicle_id,
    vb.farmer_id,
    vb.owner_id,
    vb.status,
    vb.start_at,
    vb.end_at,
    vb.rental_pricing_type,
    vb.agreed_rental_amount,
    vb.rental_terms_snapshot,
    vb.notes,
    vb.accepted_at,
    vb.rejected_at,
    case when vb.status = 'rejected' then vb.rejection_reason else null end as rejection_reason,
    vb.confirmed_at,
    vb.started_at,
    vb.completed_at,
    vb.cancelled_at,
    case when vb.status = 'cancelled' then vb.cancellation_reason else null end as cancellation_reason,
    vb.disputed_at,
    case when vb.status = 'disputed' then vb.dispute_reason else null end as dispute_reason,
    vb.status_version,
    vb.created_at,
    vb.updated_at,
    v.title as vehicle_title,
    v.category as vehicle_category,
    v.brand as vehicle_brand,
    v.model as vehicle_model,
    v.district as vehicle_district,
    v.taluk as vehicle_taluk,
    v.village as vehicle_village,
    cp.id as counterpart_id,
    cp.full_name as counterpart_name,
    cp.role as counterpart_role,
    cp.role_verified as counterpart_verified,
    cp.district as counterpart_district,
    cp.taluk as counterpart_taluk,
    case
      when vb.status in ('accepted', 'confirmed', 'in_progress', 'disputed') then cp.phone
      else null
    end as counterpart_phone
  from public.vehicle_bookings vb
  join public.vehicles v on v.id = vb.vehicle_id
  join public.profiles cp on cp.id = case
    when vb.farmer_id = caller_id then vb.owner_id
    else vb.farmer_id
  end
  where (
    vb.farmer_id = caller_id
    or vb.owner_id = caller_id
    or public.current_user_is_admin()
  )
    and (
      filter_bucket is null
      or filter_bucket = 'all'
      or (filter_bucket = 'upcoming' and vb.status in ('pending', 'accepted', 'confirmed'))
      or (filter_bucket = 'active' and vb.status in ('in_progress', 'disputed'))
      or (filter_bucket = 'completed' and vb.status = 'completed')
      or (filter_bucket = 'cancelled' and vb.status in ('cancelled', 'rejected'))
      or (vb.status::text = filter_bucket)
    )
  order by vb.start_at desc, vb.updated_at desc;
end;
$$;

revoke all on function public.get_my_vehicle_bookings(text) from public, anon;
grant execute on function public.get_my_vehicle_bookings(text) to authenticated;

create or replace function public.get_vehicle_booking_detail(
  target_booking_id uuid
)
returns table (
  id uuid,
  vehicle_id uuid,
  farmer_id uuid,
  owner_id uuid,
  status public.vehicle_booking_status,
  start_at timestamptz,
  end_at timestamptz,
  rental_pricing_type text,
  agreed_rental_amount numeric,
  rental_terms_snapshot text,
  notes text,
  accepted_at timestamptz,
  rejected_at timestamptz,
  rejection_reason text,
  confirmed_at timestamptz,
  started_at timestamptz,
  completed_at timestamptz,
  cancelled_at timestamptz,
  cancellation_reason text,
  disputed_at timestamptz,
  dispute_reason text,
  status_version integer,
  created_at timestamptz,
  updated_at timestamptz,
  vehicle_title text,
  vehicle_category public.vehicle_category,
  vehicle_brand text,
  vehicle_model text,
  vehicle_manufacturing_year integer,
  vehicle_includes_operator boolean,
  vehicle_includes_fuel boolean,
  vehicle_district text,
  vehicle_taluk text,
  vehicle_village text,
  approx_latitude double precision,
  approx_longitude double precision,
  exact_latitude double precision,
  exact_longitude double precision,
  location_is_exact boolean,
  counterpart_id uuid,
  counterpart_name text,
  counterpart_role public.user_role,
  counterpart_verified boolean,
  counterpart_district text,
  counterpart_taluk text,
  counterpart_village text,
  counterpart_phone text
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  caller_id uuid := auth.uid();
  is_admin boolean := public.current_user_is_admin();
  vb public.vehicle_bookings%rowtype;
  v public.vehicles%rowtype;
  can_see_exact boolean := false;
begin
  if caller_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  select * into vb from public.vehicle_bookings b where b.id = target_booking_id;
  if not found then
    return;
  end if;

  if vb.farmer_id <> caller_id and vb.owner_id <> caller_id and not is_admin then
    raise exception 'Unauthorized: vehicle booking access restricted to participants'
      using errcode = '42501';
  end if;

  select * into v from public.vehicles veh where veh.id = vb.vehicle_id;

  can_see_exact := (
    vb.owner_id = caller_id
    or is_admin
    or (
      v.share_exact_location = true
      and vb.status in ('confirmed', 'in_progress', 'disputed')
    )
  );

  return query
  select
    vb.id,
    vb.vehicle_id,
    vb.farmer_id,
    vb.owner_id,
    vb.status,
    vb.start_at,
    vb.end_at,
    vb.rental_pricing_type,
    vb.agreed_rental_amount,
    vb.rental_terms_snapshot,
    vb.notes,
    vb.accepted_at,
    vb.rejected_at,
    case when vb.status = 'rejected' then vb.rejection_reason else null end as rejection_reason,
    vb.confirmed_at,
    vb.started_at,
    vb.completed_at,
    vb.cancelled_at,
    case when vb.status = 'cancelled' then vb.cancellation_reason else null end as cancellation_reason,
    vb.disputed_at,
    case when vb.status = 'disputed' then vb.dispute_reason else null end as dispute_reason,
    vb.status_version,
    vb.created_at,
    vb.updated_at,
    v.title as vehicle_title,
    v.category as vehicle_category,
    v.brand as vehicle_brand,
    v.model as vehicle_model,
    v.manufacturing_year as vehicle_manufacturing_year,
    v.includes_operator as vehicle_includes_operator,
    v.includes_fuel as vehicle_includes_fuel,
    v.district as vehicle_district,
    v.taluk as vehicle_taluk,
    v.village as vehicle_village,
    greatest(-89.9, least(89.9,
      round((v.latitude / 0.015)::numeric, 0)::double precision * 0.015
      + (((hashtext(v.id::text) % 7) - 3)::double precision * 0.001)
    )) as approx_latitude,
    greatest(-179.9, least(179.9,
      round((v.longitude / 0.015)::numeric, 0)::double precision * 0.015
      + ((((hashtext(v.id::text || ':lng')) % 7) - 3)::double precision * 0.001)
    )) as approx_longitude,
    case when can_see_exact then v.latitude else null end as exact_latitude,
    case when can_see_exact then v.longitude else null end as exact_longitude,
    can_see_exact as location_is_exact,
    cp.id as counterpart_id,
    cp.full_name as counterpart_name,
    cp.role as counterpart_role,
    cp.role_verified as counterpart_verified,
    cp.district as counterpart_district,
    cp.taluk as counterpart_taluk,
    cp.village as counterpart_village,
    case
      when vb.status in ('accepted', 'confirmed', 'in_progress', 'disputed') then cp.phone
      else null
    end as counterpart_phone
  from public.profiles cp
  where cp.id = case
    when vb.farmer_id = caller_id then vb.owner_id
    else vb.farmer_id
  end;
end;
$$;

revoke all on function public.get_vehicle_booking_detail(uuid) from public, anon;
grant execute on function public.get_vehicle_booking_detail(uuid) to authenticated;

-- 10. Polymorphic & Constraint-Safe Extension of Phase 6 Chat for Vehicle Bookings
alter table public.conversations
  add column if not exists booking_type text not null default 'work',
  add column if not exists vehicle_booking_id uuid unique references public.vehicle_bookings(id) on delete cascade,
  add column if not exists vehicle_id uuid references public.vehicles(id) on delete cascade,
  add column if not exists vehicle_owner_id uuid references public.profiles(id) on delete cascade;

alter table public.conversations
  alter column booking_id drop not null,
  alter column work_post_id drop not null,
  alter column labour_id drop not null;

alter table public.conversations
  drop constraint if exists chk_conversations_distinct_participants,
  drop constraint if exists chk_conversations_booking_kind;

alter table public.conversations
  add constraint chk_conversations_booking_kind check (
    (
      booking_type = 'work'
      and booking_id is not null
      and work_post_id is not null
      and labour_id is not null
      and vehicle_booking_id is null
      and vehicle_id is null
      and vehicle_owner_id is null
      and farmer_id <> labour_id
    )
    or (
      booking_type = 'vehicle'
      and vehicle_booking_id is not null
      and vehicle_id is not null
      and vehicle_owner_id is not null
      and booking_id is null
      and work_post_id is null
      and labour_id is null
      and farmer_id <> vehicle_owner_id
    )
  );

create index if not exists idx_conversations_vehicle_owner_last
  on public.conversations (vehicle_owner_id, coalesce(last_message_at, created_at) desc)
  where vehicle_owner_id is not null;

create or replace function public.is_conversation_participant(
  target_conversation_id uuid,
  target_user_id uuid default auth.uid()
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.conversations c
    where c.id = target_conversation_id
      and (
        c.farmer_id = target_user_id
        or c.labour_id = target_user_id
        or c.vehicle_owner_id = target_user_id
      )
  );
$$;

revoke all on function public.is_conversation_participant(uuid, uuid) from public, anon;
grant execute on function public.is_conversation_participant(uuid, uuid) to authenticated;

drop policy if exists "Conversation participants and admins can view conversations" on public.conversations;
create policy "Conversation participants and admins can view conversations"
  on public.conversations
  for select
  to authenticated
  using (
    auth.uid() = farmer_id
    or auth.uid() = labour_id
    or auth.uid() = vehicle_owner_id
    or public.current_user_is_admin()
  );

create or replace function public.get_or_create_vehicle_booking_conversation(
  target_vehicle_booking_id uuid
)
returns public.conversations
language plpgsql
security definer
set search_path = public
as $$
declare
  caller_id uuid := auth.uid();
  caller_role public.user_role;
  caller_active boolean := false;
  vb public.vehicle_bookings%rowtype;
  conv public.conversations%rowtype;
begin
  if caller_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  select role, is_active into caller_role, caller_active
  from public.profiles where id = caller_id;

  if not found or not caller_active or caller_role not in ('farmer', 'vehicle_owner', 'admin') then
    raise exception 'Unauthorized account for vehicle chat' using errcode = '42501';
  end if;

  select * into vb
  from public.vehicle_bookings
  where id = target_vehicle_booking_id
  for update;

  if not found then
    raise exception 'Vehicle booking not found' using errcode = 'P0002';
  end if;

  if vb.farmer_id <> caller_id and vb.owner_id <> caller_id and not public.current_user_is_admin() then
    raise exception 'Unauthorized: only rental participants can access this conversation'
      using errcode = '42501';
  end if;

  select * into conv
  from public.conversations
  where vehicle_booking_id = vb.id;

  if found then
    return conv;
  end if;

  if vb.status not in ('pending', 'accepted', 'confirmed', 'in_progress', 'disputed') then
    raise exception 'Conversations can only be started for open or active rentals (current: %)', vb.status
      using errcode = '22023';
  end if;

  insert into public.conversations (
    booking_type,
    vehicle_booking_id,
    vehicle_id,
    farmer_id,
    vehicle_owner_id
  )
  values (
    'vehicle',
    vb.id,
    vb.vehicle_id,
    vb.farmer_id,
    vb.owner_id
  )
  on conflict (vehicle_booking_id) do update
    set updated_at = timezone('utc', now())
  returning * into conv;

  return conv;
end;
$$;

revoke all on function public.get_or_create_vehicle_booking_conversation(uuid) from public, anon;
grant execute on function public.get_or_create_vehicle_booking_conversation(uuid) to authenticated;

-- Update unified Phase 6 chat readers & writers cleanly to handle BOTH booking_type = 'work' and 'vehicle'
drop function if exists public.get_my_conversations();
create or replace function public.get_my_conversations()
returns table (
  id uuid,
  booking_type text,
  booking_id uuid,
  work_post_id uuid,
  vehicle_booking_id uuid,
  vehicle_id uuid,
  booking_status text,
  scheduled_start_date text,
  agreed_wage_type text,
  agreed_wage_amount numeric,
  worker_count integer,
  post_title text,
  post_category text,
  farmer_id uuid,
  labour_id uuid,
  vehicle_owner_id uuid,
  counterpart_id uuid,
  counterpart_name text,
  counterpart_role public.user_role,
  counterpart_verified boolean,
  counterpart_district text,
  counterpart_taluk text,
  last_message_at timestamptz,
  last_message_preview text,
  last_sender_id uuid,
  unread_count bigint,
  is_read_only boolean,
  blocked_by_me boolean,
  blocked_by_counterpart boolean,
  created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  caller_id uuid := auth.uid();
  caller_role public.user_role;
  caller_active boolean := false;
begin
  if caller_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  select role, is_active into caller_role, caller_active
  from public.profiles where id = caller_id;

  if not found or not caller_active or caller_role not in ('farmer', 'labour', 'vehicle_owner', 'admin') then
    raise exception 'Unauthorized account for chat' using errcode = '42501';
  end if;

  return query
  select
    c.id,
    c.booking_type,
    c.booking_id,
    c.work_post_id,
    c.vehicle_booking_id,
    c.vehicle_id,
    case
      when c.booking_type = 'vehicle' then vb.status::text
      else wb.status::text
    end as booking_status,
    case
      when c.booking_type = 'vehicle' then to_char(vb.start_at at time zone 'UTC', 'YYYY-MM-DD')
      else wb.scheduled_start_date::text
    end as scheduled_start_date,
    case
      when c.booking_type = 'vehicle' then vb.rental_pricing_type
      else wb.agreed_wage_type::text
    end as agreed_wage_type,
    case
      when c.booking_type = 'vehicle' then vb.agreed_rental_amount
      else wb.agreed_wage_amount
    end as agreed_wage_amount,
    case
      when c.booking_type = 'vehicle' then 1
      else wb.worker_count
    end as worker_count,
    case
      when c.booking_type = 'vehicle' then veh.title
      else wp.title
    end as post_title,
    case
      when c.booking_type = 'vehicle' then veh.category::text
      else wp.work_category
    end as post_category,
    c.farmer_id,
    c.labour_id,
    c.vehicle_owner_id,
    cp.id as counterpart_id,
    cp.full_name as counterpart_name,
    cp.role as counterpart_role,
    cp.role_verified as counterpart_verified,
    cp.district as counterpart_district,
    cp.taluk as counterpart_taluk,
    c.last_message_at,
    c.last_message_preview,
    c.last_sender_id,
    (
      select count(*)
      from public.chat_messages cm
      where cm.conversation_id = c.id
        and cm.sender_id <> caller_id
        and cm.created_at > coalesce(my_read.last_read_at, '1970-01-01T00:00:00Z'::timestamptz)
    ) as unread_count,
    case
      when c.booking_type = 'vehicle' then (vb.status in ('rejected', 'completed', 'cancelled'))
      else (wb.status in ('completed', 'cancelled'))
    end as is_read_only,
    exists (
      select 1 from public.user_blocks ub
      where ub.blocker_id = caller_id and ub.blocked_id = cp.id
    ) as blocked_by_me,
    exists (
      select 1 from public.user_blocks ub
      where ub.blocker_id = cp.id and ub.blocked_id = caller_id
    ) as blocked_by_counterpart,
    c.created_at
  from public.conversations c
  left join public.work_bookings wb on wb.id = c.booking_id
  left join public.work_posts wp on wp.id = c.work_post_id
  left join public.vehicle_bookings vb on vb.id = c.vehicle_booking_id
  left join public.vehicles veh on veh.id = c.vehicle_id
  join public.profiles cp on cp.id = case
    when c.booking_type = 'vehicle' then
      case when c.farmer_id = caller_id then c.vehicle_owner_id else c.farmer_id end
    else
      case when c.farmer_id = caller_id then c.labour_id else c.farmer_id end
  end
  left join public.chat_message_reads my_read
    on my_read.conversation_id = c.id
   and my_read.user_id = caller_id
  where c.farmer_id = caller_id
     or c.labour_id = caller_id
     or c.vehicle_owner_id = caller_id
     or public.current_user_is_admin()
  order by coalesce(c.last_message_at, c.created_at) desc;
end;
$$;

revoke all on function public.get_my_conversations() from public, anon;
grant execute on function public.get_my_conversations() to authenticated;

drop function if exists public.get_conversation_detail(uuid);
create or replace function public.get_conversation_detail(
  target_conversation_id uuid
)
returns table (
  id uuid,
  booking_type text,
  booking_id uuid,
  work_post_id uuid,
  vehicle_booking_id uuid,
  vehicle_id uuid,
  booking_status text,
  scheduled_start_date text,
  agreed_wage_type text,
  agreed_wage_amount numeric,
  worker_count integer,
  agreed_duration_value integer,
  agreed_duration_unit text,
  post_title text,
  post_category text,
  post_district text,
  post_taluk text,
  post_village text,
  farmer_id uuid,
  labour_id uuid,
  vehicle_owner_id uuid,
  counterpart_id uuid,
  counterpart_name text,
  counterpart_role public.user_role,
  counterpart_verified boolean,
  counterpart_district text,
  counterpart_taluk text,
  my_last_read_at timestamptz,
  counterpart_last_read_at timestamptz,
  is_read_only boolean,
  blocked_by_me boolean,
  blocked_by_counterpart boolean,
  created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  caller_id uuid := auth.uid();
  is_admin boolean := public.current_user_is_admin();
  conv public.conversations%rowtype;
begin
  if caller_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  select * into conv from public.conversations c where c.id = target_conversation_id;
  if not found then
    return;
  end if;

  if conv.farmer_id <> caller_id
     and coalesce(conv.labour_id, '00000000-0000-0000-0000-000000000000'::uuid) <> caller_id
     and coalesce(conv.vehicle_owner_id, '00000000-0000-0000-0000-000000000000'::uuid) <> caller_id
     and not is_admin then
    raise exception 'Unauthorized: conversation access restricted to participants'
      using errcode = '42501';
  end if;

  return query
  select
    conv.id,
    conv.booking_type,
    conv.booking_id,
    conv.work_post_id,
    conv.vehicle_booking_id,
    conv.vehicle_id,
    case when conv.booking_type = 'vehicle' then vb.status::text else wb.status::text end as booking_status,
    case
      when conv.booking_type = 'vehicle' then to_char(vb.start_at at time zone 'UTC', 'YYYY-MM-DD HH24:MI')
      else wb.scheduled_start_date::text
    end as scheduled_start_date,
    case when conv.booking_type = 'vehicle' then vb.rental_pricing_type else wb.agreed_wage_type::text end as agreed_wage_type,
    case when conv.booking_type = 'vehicle' then vb.agreed_rental_amount else wb.agreed_wage_amount end as agreed_wage_amount,
    case when conv.booking_type = 'vehicle' then 1 else wb.worker_count end as worker_count,
    case when conv.booking_type = 'vehicle' then null else coalesce(wb.agreed_duration_value, wp.expected_duration_value) end as agreed_duration_value,
    case when conv.booking_type = 'vehicle' then null else coalesce(wb.agreed_duration_unit, wp.expected_duration_unit) end as agreed_duration_unit,
    case when conv.booking_type = 'vehicle' then veh.title else wp.title end as post_title,
    case when conv.booking_type = 'vehicle' then veh.category::text else wp.work_category end as post_category,
    case when conv.booking_type = 'vehicle' then veh.district else wp.district end as post_district,
    case when conv.booking_type = 'vehicle' then veh.taluk else wp.taluk end as post_taluk,
    case when conv.booking_type = 'vehicle' then veh.village else wp.village end as post_village,
    conv.farmer_id,
    conv.labour_id,
    conv.vehicle_owner_id,
    cp.id as counterpart_id,
    cp.full_name as counterpart_name,
    cp.role as counterpart_role,
    cp.role_verified as counterpart_verified,
    cp.district as counterpart_district,
    cp.taluk as counterpart_taluk,
    my_read.last_read_at as my_last_read_at,
    cp_read.last_read_at as counterpart_last_read_at,
    case
      when conv.booking_type = 'vehicle' then (vb.status in ('rejected', 'completed', 'cancelled'))
      else (wb.status in ('completed', 'cancelled'))
    end as is_read_only,
    exists (
      select 1 from public.user_blocks ub
      where ub.blocker_id = caller_id and ub.blocked_id = cp.id
    ) as blocked_by_me,
    exists (
      select 1 from public.user_blocks ub
      where ub.blocker_id = cp.id and ub.blocked_id = caller_id
    ) as blocked_by_counterpart,
    conv.created_at
  from public.profiles cp
  left join public.work_bookings wb on wb.id = conv.booking_id
  left join public.work_posts wp on wp.id = conv.work_post_id
  left join public.vehicle_bookings vb on vb.id = conv.vehicle_booking_id
  left join public.vehicles veh on veh.id = conv.vehicle_id
  left join public.chat_message_reads my_read
    on my_read.conversation_id = conv.id
   and my_read.user_id = caller_id
  left join public.chat_message_reads cp_read
    on cp_read.conversation_id = conv.id
   and cp_read.user_id = cp.id
  where cp.id = case
    when conv.booking_type = 'vehicle' then
      case when conv.farmer_id = caller_id then conv.vehicle_owner_id else conv.farmer_id end
    else
      case when conv.farmer_id = caller_id then conv.labour_id else conv.farmer_id end
  end;
end;
$$;

revoke all on function public.get_conversation_detail(uuid) from public, anon;
grant execute on function public.get_conversation_detail(uuid) to authenticated;

-- Update get_conversation_messages, send_chat_message, mark_conversation_read, block/unblock, report to respect vehicle_owner_id too
create or replace function public.get_conversation_messages(
  target_conversation_id uuid,
  before_ts timestamptz default null,
  limit_count integer default 25
)
returns table (
  id uuid,
  conversation_id uuid,
  sender_id uuid,
  body text,
  has_attachments boolean,
  client_message_id text,
  delivered_at timestamptz,
  created_at timestamptz,
  attachments jsonb
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  caller_id uuid := auth.uid();
  is_admin boolean := public.current_user_is_admin();
  conv public.conversations%rowtype;
  clamped_limit integer := least(greatest(coalesce(limit_count, 25), 1), 50);
begin
  if caller_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  select * into conv from public.conversations c where c.id = target_conversation_id;
  if not found then
    return;
  end if;

  if not public.is_conversation_participant(conv.id, caller_id) and not is_admin then
    raise exception 'Unauthorized: messages access restricted to conversation participants'
      using errcode = '42501';
  end if;

  return query
  select
    cm.id,
    cm.conversation_id,
    cm.sender_id,
    cm.body,
    cm.has_attachments,
    cm.client_message_id,
    cm.delivered_at,
    cm.created_at,
    coalesce(
      (
        select jsonb_agg(
          jsonb_build_object(
            'id', ca.id,
            'storage_path', ca.storage_path,
            'mime_type', ca.mime_type,
            'file_size_bytes', ca.file_size_bytes,
            'original_filename', ca.original_filename,
            'created_at', ca.created_at
          )
          order by ca.created_at asc
        )
        from public.chat_attachments ca
        where ca.message_id = cm.id
      ),
      '[]'::jsonb
    ) as attachments
  from public.chat_messages cm
  where cm.conversation_id = target_conversation_id
    and (before_ts is null or cm.created_at < before_ts)
  order by cm.created_at desc, cm.id desc
  limit clamped_limit + 1;
end;
$$;

create or replace function public.send_chat_message(
  target_conversation_id uuid,
  message_body text default null,
  attachment_items jsonb default '[]'::jsonb,
  client_msg_id text default null
)
returns public.chat_messages
language plpgsql
security definer
set search_path = public
as $$
declare
  caller_id uuid := auth.uid();
  caller_name text;
  caller_active boolean := false;
  conv public.conversations%rowtype;
  wb public.work_bookings%rowtype;
  vb public.vehicle_bookings%rowtype;
  subject_title text;
  clean_body text := nullif(trim(coalesce(message_body, '')), '');
  clean_client_id text := nullif(trim(coalesce(client_msg_id, '')), '');
  att_count integer := case
    when attachment_items is not null and jsonb_typeof(attachment_items) = 'array'
      then jsonb_array_length(attachment_items)
    else 0
  end;
  existing_msg public.chat_messages%rowtype;
  created_msg public.chat_messages%rowtype;
  att_item jsonb;
  att_path text;
  att_mime text;
  att_size integer;
  att_name text;
  expected_prefix text;
  recent_10s integer := 0;
  recent_60s integer := 0;
  counterpart_uid uuid;
  preview_text text;
begin
  if caller_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  select full_name, is_active into caller_name, caller_active
  from public.profiles where id = caller_id;

  if not found or not caller_active then
    raise exception 'Unauthorized account' using errcode = '42501';
  end if;

  select * into conv from public.conversations where id = target_conversation_id for update;
  if not found then
    raise exception 'Conversation not found' using errcode = 'P0002';
  end if;

  if not public.is_conversation_participant(conv.id, caller_id) then
    raise exception 'Unauthorized: only conversation participants can send messages'
      using errcode = '42501';
  end if;

  if clean_client_id is not null then
    select * into existing_msg
    from public.chat_messages
    where conversation_id = conv.id and sender_id = caller_id and client_message_id = clean_client_id;
    if found then
      return existing_msg;
    end if;
  end if;

  if conv.booking_type = 'vehicle' then
    select * into vb from public.vehicle_bookings where id = conv.vehicle_booking_id;
    if vb.status in ('rejected', 'completed', 'cancelled') then
      raise exception 'Conversation is read-only because booking is %', vb.status using errcode = '22023';
    end if;
    counterpart_uid := case when conv.farmer_id = caller_id then conv.vehicle_owner_id else conv.farmer_id end;
    select title into subject_title from public.vehicles where id = conv.vehicle_id;
  else
    select * into wb from public.work_bookings where id = conv.booking_id;
    if wb.status in ('completed', 'cancelled') then
      raise exception 'Conversation is read-only because booking is %', wb.status using errcode = '22023';
    end if;
    counterpart_uid := case when conv.farmer_id = caller_id then conv.labour_id else conv.farmer_id end;
    select title into subject_title from public.work_posts where id = conv.work_post_id;
  end if;

  if exists (
    select 1 from public.user_blocks ub
    where (ub.blocker_id = caller_id and ub.blocked_id = counterpart_uid)
       or (ub.blocker_id = counterpart_uid and ub.blocked_id = caller_id)
  ) then
    raise exception 'Messaging is blocked between conversation participants' using errcode = '42501';
  end if;

  if att_count > 3 then
    raise exception 'Maximum 3 attachments per message' using errcode = '22023';
  end if;

  if clean_body is null and att_count = 0 then
    raise exception 'Message text or attachment is required' using errcode = '22023';
  end if;

  if clean_body is not null and char_length(clean_body) > 2000 then
    raise exception 'Message text must be 2000 characters or fewer' using errcode = '22023';
  end if;

  select count(*) into recent_10s from public.chat_messages
  where sender_id = caller_id and created_at >= timezone('utc', now()) - interval '10 seconds';

  select count(*) into recent_60s from public.chat_messages
  where sender_id = caller_id and created_at >= timezone('utc', now()) - interval '60 seconds';

  if recent_10s >= 5 or recent_60s >= 15 then
    raise exception 'Rate limit exceeded: please wait before sending more messages' using errcode = '42901';
  end if;

  insert into public.chat_messages (
    conversation_id, sender_id, body, has_attachments, client_message_id
  )
  values (
    conv.id, caller_id, clean_body, att_count > 0, clean_client_id
  )
  returning * into created_msg;

  expected_prefix := conv.id::text || '/' || caller_id::text || '/';

  if att_count > 0 then
    for att_item in select * from jsonb_array_elements(attachment_items)
    loop
      att_path := trim(coalesce(att_item->>'storagePath', ''));
      att_mime := trim(coalesce(att_item->>'mimeType', ''));
      att_size := coalesce((att_item->>'fileSizeBytes')::integer, 0);
      att_name := nullif(trim(coalesce(att_item->>'originalFilename', '')), '');

      if att_path = '' or att_path like '%..%' or left(att_path, char_length(expected_prefix)) <> expected_prefix then
        raise exception 'Unauthorized attachment ownership or path' using errcode = '42501';
      end if;

      if att_mime not in ('image/jpeg', 'image/png', 'image/webp') or att_size <= 0 or att_size > 5242880 then
        raise exception 'Invalid attachment metadata' using errcode = '22023';
      end if;

      insert into public.chat_attachments (
        message_id, conversation_id, uploader_id, storage_path, mime_type, file_size_bytes, original_filename
      )
      values (
        created_msg.id, conv.id, caller_id, att_path, att_mime, att_size, left(att_name, 180)
      );
    end loop;
  end if;

  preview_text := case
    when clean_body is not null then left(regexp_replace(clean_body, '\s+', ' ', 'g'), 140)
    else '[Image attachment]'
  end;

  update public.conversations
  set
    last_message_at = created_msg.created_at,
    last_message_preview = preview_text,
    last_sender_id = caller_id
  where id = conv.id;

  insert into public.chat_message_reads (
    conversation_id, user_id, last_read_message_id, last_read_at
  )
  values (
    conv.id, caller_id, created_msg.id, created_msg.created_at
  )
  on conflict (conversation_id, user_id) do update
    set
      last_read_message_id = excluded.last_read_message_id,
      last_read_at = greatest(public.chat_message_reads.last_read_at, excluded.last_read_at);

  perform public.emit_chat_notification(
    counterpart_uid,
    caller_id,
    conv.id,
    conv.booking_id,
    conv.work_post_id,
    'New message on booking',
    format('%s sent a message regarding "%s".', coalesce(caller_name, 'Participant'), coalesce(subject_title, 'booking')),
    format('chat:%s:bucket:%s', conv.id, floor(extract(epoch from timezone('utc', now())) / 60)::bigint)
  );

  return created_msg;
end;
$$;

create or replace function public.mark_conversation_read(
  target_conversation_id uuid,
  target_message_id uuid default null
)
returns public.chat_message_reads
language plpgsql
security definer
set search_path = public
as $$
declare
  caller_id uuid := auth.uid();
  conv public.conversations%rowtype;
  resolved_msg_id uuid;
  resolved_read_ts timestamptz;
  read_rec public.chat_message_reads%rowtype;
begin
  if caller_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  select * into conv from public.conversations where id = target_conversation_id;
  if not found then
    raise exception 'Conversation not found' using errcode = 'P0002';
  end if;

  if not public.is_conversation_participant(conv.id, caller_id) then
    raise exception 'Unauthorized: read receipts restricted to conversation participants' using errcode = '42501';
  end if;

  if target_message_id is not null then
    select id, created_at into resolved_msg_id, resolved_read_ts
    from public.chat_messages
    where id = target_message_id and conversation_id = target_conversation_id;
    if not found then
      raise exception 'Message does not belong to conversation' using errcode = '22023';
    end if;
  else
    select id, created_at into resolved_msg_id, resolved_read_ts
    from public.chat_messages
    where conversation_id = target_conversation_id
    order by created_at desc, id desc
    limit 1;
  end if;

  resolved_read_ts := coalesce(resolved_read_ts, timezone('utc', now()));

  insert into public.chat_message_reads (
    conversation_id, user_id, last_read_message_id, last_read_at
  )
  values (
    target_conversation_id, caller_id, resolved_msg_id, resolved_read_ts
  )
  on conflict (conversation_id, user_id) do update
    set
      last_read_message_id = case
        when excluded.last_read_at >= public.chat_message_reads.last_read_at
          then coalesce(excluded.last_read_message_id, public.chat_message_reads.last_read_message_id)
        else public.chat_message_reads.last_read_message_id
      end,
      last_read_at = greatest(public.chat_message_reads.last_read_at, excluded.last_read_at)
  returning * into read_rec;

  update public.notifications
  set read_at = coalesce(read_at, timezone('utc', now()))
  where recipient_id = caller_id
    and conversation_id = target_conversation_id
    and read_at is null;

  return read_rec;
end;
$$;

create or replace function public.block_chat_user(
  target_conversation_id uuid,
  block_reason text default null
)
returns public.user_blocks
language plpgsql
security definer
set search_path = public
as $$
declare
  caller_id uuid := auth.uid();
  conv public.conversations%rowtype;
  counterpart_id uuid;
  clean_reason text := nullif(trim(coalesce(block_reason, '')), '');
  block_rec public.user_blocks%rowtype;
begin
  if caller_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  select * into conv from public.conversations where id = target_conversation_id;
  if not found then
    raise exception 'Conversation not found' using errcode = 'P0002';
  end if;

  if not public.is_conversation_participant(conv.id, caller_id) then
    raise exception 'Unauthorized: only participants can block in this conversation' using errcode = '42501';
  end if;

  counterpart_id := case
    when conv.booking_type = 'vehicle' then
      case when conv.farmer_id = caller_id then conv.vehicle_owner_id else conv.farmer_id end
    else
      case when conv.farmer_id = caller_id then conv.labour_id else conv.farmer_id end
  end;

  insert into public.user_blocks (blocker_id, blocked_id, conversation_id, reason)
  values (caller_id, counterpart_id, conv.id, left(clean_reason, 500))
  on conflict (blocker_id, blocked_id) do update
    set conversation_id = excluded.conversation_id,
        reason = coalesce(excluded.reason, public.user_blocks.reason)
  returning * into block_rec;

  return block_rec;
end;
$$;

create or replace function public.unblock_chat_user(
  target_conversation_id uuid
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  caller_id uuid := auth.uid();
  conv public.conversations%rowtype;
  counterpart_id uuid;
  deleted_rows integer := 0;
begin
  if caller_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  select * into conv from public.conversations where id = target_conversation_id;
  if not found then
    raise exception 'Conversation not found' using errcode = 'P0002';
  end if;

  if not public.is_conversation_participant(conv.id, caller_id) then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;

  counterpart_id := case
    when conv.booking_type = 'vehicle' then
      case when conv.farmer_id = caller_id then conv.vehicle_owner_id else conv.farmer_id end
    else
      case when conv.farmer_id = caller_id then conv.labour_id else conv.farmer_id end
  end;

  delete from public.user_blocks where blocker_id = caller_id and blocked_id = counterpart_id;
  get diagnostics deleted_rows = row_count;
  return deleted_rows > 0;
end;
$$;

create or replace function public.report_chat_content(
  target_conversation_id uuid,
  target_reason public.chat_report_reason,
  report_details text,
  target_message_id uuid default null
)
returns table (
  id uuid,
  reason_code public.chat_report_reason,
  status public.chat_report_status,
  created_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
declare
  caller_id uuid := auth.uid();
  conv public.conversations%rowtype;
  reported_id uuid;
  clean_details text := trim(coalesce(report_details, ''));
  msg_rec public.chat_messages%rowtype;
  evidence jsonb := '{}'::jsonb;
  created_report public.chat_reports%rowtype;
begin
  if caller_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  select * into conv from public.conversations where id = target_conversation_id;
  if not found then
    raise exception 'Conversation not found' using errcode = 'P0002';
  end if;

  if not public.is_conversation_participant(conv.id, caller_id) then
    raise exception 'Unauthorized: only participants can report content in this conversation'
      using errcode = '42501';
  end if;

  if char_length(clean_details) < 10 or char_length(clean_details) > 1000 then
    raise exception 'Report details must be between 10 and 1000 characters' using errcode = '22023';
  end if;

  reported_id := case
    when conv.booking_type = 'vehicle' then
      case when conv.farmer_id = caller_id then conv.vehicle_owner_id else conv.farmer_id end
    else
      case when conv.farmer_id = caller_id then conv.labour_id else conv.farmer_id end
  end;

  if target_message_id is not null then
    select * into msg_rec
    from public.chat_messages
    where id = target_message_id and conversation_id = target_conversation_id;
    if not found then
      raise exception 'Reported message does not belong to this conversation' using errcode = '22023';
    end if;

    evidence := jsonb_build_object(
      'booking_type', conv.booking_type,
      'work_booking_id', conv.booking_id,
      'vehicle_booking_id', conv.vehicle_booking_id,
      'conversation_id', conv.id,
      'message_id', msg_rec.id,
      'message_sender_id', msg_rec.sender_id,
      'message_body', msg_rec.body,
      'message_created_at', msg_rec.created_at,
      'captured_at', timezone('utc', now())
    );
  else
    evidence := jsonb_build_object(
      'booking_type', conv.booking_type,
      'work_booking_id', conv.booking_id,
      'vehicle_booking_id', conv.vehicle_booking_id,
      'conversation_id', conv.id,
      'last_message_at', conv.last_message_at,
      'captured_at', timezone('utc', now())
    );
  end if;

  insert into public.chat_reports (
    reporter_id, reported_user_id, conversation_id, message_id, reason_code, details, evidence_snapshot
  )
  values (
    caller_id, reported_id, conv.id, target_message_id, target_reason, clean_details, evidence
  )
  returning * into created_report;

  return query
  select created_report.id, created_report.reason_code, created_report.status, created_report.created_at;
end;
$$;

-- Update chat-attachments storage policies to include vehicle_owner_id & vehicle_bookings writable statuses
do $$
begin
  if exists (
    select 1 from information_schema.tables
    where table_schema = 'storage' and table_name = 'objects'
  ) then
    execute 'drop policy if exists "Conversation participants can upload chat attachments" on storage.objects';
    execute $pol$
      create policy "Conversation participants can upload chat attachments"
        on storage.objects
        for insert
        to authenticated
        with check (
          bucket_id = 'chat-attachments'
          and array_length(storage.foldername(name), 1) >= 2
          and (storage.foldername(name))[2] = auth.uid()::text
          and exists (
            select 1
            from public.conversations c
            left join public.work_bookings wb on wb.id = c.booking_id
            left join public.vehicle_bookings vb on vb.id = c.vehicle_booking_id
            where c.id::text = (storage.foldername(name))[1]
              and (
                c.farmer_id = auth.uid()
                or c.labour_id = auth.uid()
                or c.vehicle_owner_id = auth.uid()
              )
              and (
                (c.booking_type = 'work' and wb.status in ('pending_confirmation', 'confirmed', 'in_progress', 'disputed'))
                or (c.booking_type = 'vehicle' and vb.status in ('pending', 'accepted', 'confirmed', 'in_progress', 'disputed'))
              )
              and not exists (
                select 1 from public.user_blocks ub
                where (ub.blocker_id = auth.uid() and (ub.blocked_id = c.farmer_id or ub.blocked_id = c.labour_id or ub.blocked_id = c.vehicle_owner_id))
                   or (ub.blocked_id = auth.uid() and (ub.blocker_id = c.farmer_id or ub.blocker_id = c.labour_id or ub.blocker_id = c.vehicle_owner_id))
              )
          )
        )
    $pol$;

    execute 'drop policy if exists "Conversation participants can read chat attachments" on storage.objects';
    execute $pol$
      create policy "Conversation participants can read chat attachments"
        on storage.objects
        for select
        to authenticated
        using (
          bucket_id = 'chat-attachments'
          and (
            public.current_user_is_admin()
            or (
              array_length(storage.foldername(name), 1) >= 2
              and exists (
                select 1
                from public.conversations c
                where c.id::text = (storage.foldername(name))[1]
                  and (
                    c.farmer_id = auth.uid()
                    or c.labour_id = auth.uid()
                    or c.vehicle_owner_id = auth.uid()
                  )
              )
            )
          )
        )
    $pol$;
  end if;
end
$$;

-- 11. Private vehicle-photos & private vehicle-documents Storage buckets + strict RLS
do $$
begin
  if exists (
    select 1 from information_schema.tables
    where table_schema = 'storage' and table_name = 'buckets'
  ) then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values (
      'vehicle-photos',
      'vehicle-photos',
      false,
      5242880,
      array['image/jpeg', 'image/png', 'image/webp']
    )
    on conflict (id) do update
    set
      public = false,
      file_size_limit = 5242880,
      allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];

    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values (
      'vehicle-documents',
      'vehicle-documents',
      false,
      5242880,
      array['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
    )
    on conflict (id) do update
    set
      public = false,
      file_size_limit = 5242880,
      allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
  end if;
end
$$;

do $$
begin
  if exists (
    select 1 from information_schema.tables
    where table_schema = 'storage' and table_name = 'objects'
  ) then
    -- vehicle-photos: authenticated farmers/users can view signed photos for active listings; owners upload/delete under own prefix
    execute 'drop policy if exists "Owners can upload vehicle photos" on storage.objects';
    execute $pol$
      create policy "Owners can upload vehicle photos"
        on storage.objects
        for insert
        to authenticated
        with check (
          bucket_id = 'vehicle-photos'
          and (storage.foldername(name))[1] = auth.uid()::text
          and exists (
            select 1 from public.profiles p
            where p.id = auth.uid() and p.role in ('vehicle_owner', 'admin') and p.is_active = true
          )
        )
    $pol$;

    execute 'drop policy if exists "Permitted users can read active vehicle photos" on storage.objects';
    execute $pol$
      create policy "Permitted users can read active vehicle photos"
        on storage.objects
        for select
        to authenticated
        using (
          bucket_id = 'vehicle-photos'
          and (
            (storage.foldername(name))[1] = auth.uid()::text
            or public.current_user_is_admin()
            or exists (
              select 1 from public.vehicles v
              where v.listing_status = 'active'
                and name = any(v.photo_paths)
            )
          )
        )
    $pol$;

    execute 'drop policy if exists "Owners can delete own vehicle photos" on storage.objects';
    execute $pol$
      create policy "Owners can delete own vehicle photos"
        on storage.objects
        for delete
        to authenticated
        using (
          bucket_id = 'vehicle-photos'
          and (
            (storage.foldername(name))[1] = auth.uid()::text
            or public.current_user_is_admin()
          )
        )
    $pol$;

    -- vehicle-documents: STRICT OWNER + ADMIN ONLY (NEVER readable by farmers or other users)
    execute 'drop policy if exists "Owners can upload own private registration documents" on storage.objects';
    execute $pol$
      create policy "Owners can upload own private registration documents"
        on storage.objects
        for insert
        to authenticated
        with check (
          bucket_id = 'vehicle-documents'
          and (storage.foldername(name))[1] = auth.uid()::text
          and exists (
            select 1 from public.profiles p
            where p.id = auth.uid() and p.role in ('vehicle_owner', 'admin') and p.is_active = true
          )
        )
    $pol$;

    execute 'drop policy if exists "Only owning vehicle owner or admin can view private documents" on storage.objects';
    execute $pol$
      create policy "Only owning vehicle owner or admin can view private documents"
        on storage.objects
        for select
        to authenticated
        using (
          bucket_id = 'vehicle-documents'
          and (
            (storage.foldername(name))[1] = auth.uid()::text
            or public.current_user_is_admin()
          )
        )
    $pol$;

    execute 'drop policy if exists "Owners can delete own private documents" on storage.objects';
    execute $pol$
      create policy "Owners can delete own private documents"
        on storage.objects
        for delete
        to authenticated
        using (
          bucket_id = 'vehicle-documents'
          and (
            (storage.foldername(name))[1] = auth.uid()::text
            or public.current_user_is_admin()
          )
        )
    $pol$;
  end if;
end
$$;

-- 12. Register vehicle_bookings with Supabase Realtime when available
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    begin
      alter publication supabase_realtime add table public.vehicle_bookings;
    exception when duplicate_object then
      null;
    end;
  end if;
end
$$;

commit;
