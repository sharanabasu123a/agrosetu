-- Phase 4: Agro Setu Work Posting, Labour Applications, Bookings & Atomic Capacity Control
-- Fixed stack: Supabase PostgreSQL

begin;

-- 1. Enumerations for work posts, wages, applications, and bookings
do $$
begin
  if not exists (
    select 1 from pg_type t
    join pg_namespace n on n.oid = t.typnamespace
    where t.typname = 'work_post_status' and n.nspname = 'public'
  ) then
    create type public.work_post_status as enum (
      'draft',
      'published',
      'paused',
      'filled',
      'in_progress',
      'completed',
      'cancelled',
      'expired'
    );
  end if;

  if not exists (
    select 1 from pg_type t
    join pg_namespace n on n.oid = t.typnamespace
    where t.typname = 'work_wage_type' and n.nspname = 'public'
  ) then
    create type public.work_wage_type as enum (
      'daily',
      'hourly',
      'fixed'
    );
  end if;

  if not exists (
    select 1 from pg_type t
    join pg_namespace n on n.oid = t.typnamespace
    where t.typname = 'work_application_status' and n.nspname = 'public'
  ) then
    create type public.work_application_status as enum (
      'pending',
      'accepted',
      'rejected',
      'withdrawn'
    );
  end if;

  if not exists (
    select 1 from pg_type t
    join pg_namespace n on n.oid = t.typnamespace
    where t.typname = 'booking_status' and n.nspname = 'public'
  ) then
    create type public.booking_status as enum (
      'confirmed',
      'in_progress',
      'completed',
      'cancelled'
    );
  end if;
end
$$;

-- 2. Work posts table
create table if not exists public.work_posts (
  id uuid primary key default gen_random_uuid(),
  farmer_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(trim(title)) between 4 and 140),
  description text not null check (char_length(trim(description)) between 10 and 2000),
  work_category text not null check (char_length(trim(work_category)) between 2 and 40),
  required_workers integer not null check (required_workers between 1 and 500),
  accepted_workers_count integer not null default 0 check (accepted_workers_count >= 0),
  start_date date not null,
  expected_duration_value integer not null check (expected_duration_value between 1 and 365),
  expected_duration_unit text not null default 'days' check (expected_duration_unit in ('hours', 'days', 'weeks')),
  wage_type public.work_wage_type not null default 'daily',
  wage_amount numeric(10, 2) not null check (wage_amount > 0 and wage_amount <= 1000000),
  state text check (state is null or char_length(trim(state)) <= 80),
  district text check (district is null or char_length(trim(district)) <= 80),
  taluk text check (taluk is null or char_length(trim(taluk)) <= 80),
  village text check (village is null or char_length(trim(village)) <= 120),
  location_label text check (location_label is null or char_length(trim(location_label)) <= 160),
  latitude double precision not null check (latitude between -90 and 90),
  longitude double precision not null check (longitude between -180 and 180),
  share_exact_location boolean not null default false,
  image_paths text[] not null default '{}' check (coalesce(array_length(image_paths, 1), 0) <= 5),
  food_provided boolean not null default false,
  accommodation_provided boolean not null default false,
  food_accommodation_notes text check (food_accommodation_notes is null or char_length(trim(food_accommodation_notes)) <= 500),
  status public.work_post_status not null default 'draft',
  published_at timestamptz,
  closed_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint chk_work_posts_capacity check (accepted_workers_count <= required_workers)
);

create index if not exists idx_work_posts_farmer_status
  on public.work_posts (farmer_id, status, start_date);

create index if not exists idx_work_posts_discoverable
  on public.work_posts (status, work_category, wage_type, latitude, longitude)
  where status = 'published';

drop trigger if exists trg_work_posts_updated_at on public.work_posts;
create trigger trg_work_posts_updated_at
  before update on public.work_posts
  for each row
  execute function public.set_updated_at();

-- 3. Work applications table (unique per work post + labour applicant)
create table if not exists public.work_applications (
  id uuid primary key default gen_random_uuid(),
  work_post_id uuid not null references public.work_posts(id) on delete cascade,
  labour_id uuid not null references public.profiles(id) on delete cascade,
  status public.work_application_status not null default 'pending',
  cover_note text check (cover_note is null or char_length(trim(cover_note)) <= 1000),
  expected_wage_override numeric(10, 2) check (expected_wage_override is null or (expected_wage_override > 0 and expected_wage_override <= 1000000)),
  decision_note text check (decision_note is null or char_length(trim(decision_note)) <= 500),
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  withdrawn_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint uq_work_applications_post_labour unique (work_post_id, labour_id)
);

create index if not exists idx_work_applications_post_status
  on public.work_applications (work_post_id, status, created_at desc);

create index if not exists idx_work_applications_labour_status
  on public.work_applications (labour_id, status, created_at desc);

drop trigger if exists trg_work_applications_updated_at on public.work_applications;
create trigger trg_work_applications_updated_at
  before update on public.work_applications
  for each row
  execute function public.set_updated_at();

-- 4. Work bookings table created from accepted applications
create table if not exists public.work_bookings (
  id uuid primary key default gen_random_uuid(),
  work_post_id uuid not null references public.work_posts(id) on delete cascade,
  application_id uuid not null unique references public.work_applications(id) on delete cascade,
  farmer_id uuid not null references public.profiles(id) on delete cascade,
  labour_id uuid not null references public.profiles(id) on delete cascade,
  status public.booking_status not null default 'confirmed',
  scheduled_start_date date not null,
  agreed_wage_type public.work_wage_type not null,
  agreed_wage_amount numeric(10, 2) not null check (agreed_wage_amount > 0),
  notes text check (notes is null or char_length(trim(notes)) <= 500),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint uq_work_bookings_post_labour unique (work_post_id, labour_id)
);

create index if not exists idx_work_bookings_farmer
  on public.work_bookings (farmer_id, status, scheduled_start_date);

create index if not exists idx_work_bookings_labour
  on public.work_bookings (labour_id, status, scheduled_start_date);

drop trigger if exists trg_work_bookings_updated_at on public.work_bookings;
create trigger trg_work_bookings_updated_at
  before update on public.work_bookings
  for each row
  execute function public.set_updated_at();

-- 5. Enforce valid work_post state transitions and capacity invariants
-- SECURITY INVOKER preserves caller role identity so `current_user` accurately reflects
-- direct user updates vs trusted backend/RPC execution.
create or replace function public.validate_work_post_write()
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
  valid_transition boolean := false;
begin
  if tg_op = 'INSERT' then
    if new.accepted_workers_count <> 0 then
      raise exception 'accepted_workers_count must start at 0'
        using errcode = '22023';
    end if;
    if new.status not in ('draft', 'published') then
      raise exception 'New work post status must be draft or published'
        using errcode = '22023';
    end if;
    if new.status = 'published' and new.published_at is null then
      new.published_at := timezone('utc', now());
    end if;
    return new;
  end if;

  if new.farmer_id is distinct from old.farmer_id and not is_backend then
    raise exception 'Unauthorized: work post owner cannot be changed'
      using errcode = '42501';
  end if;

  if new.accepted_workers_count is distinct from old.accepted_workers_count and not is_backend then
    raise exception 'Unauthorized: accepted_workers_count cannot be modified directly'
      using errcode = '42501';
  end if;

  if new.required_workers < new.accepted_workers_count then
    raise exception 'Required workers cannot be reduced below accepted worker count (%)' , new.accepted_workers_count
      using errcode = '23514';
  end if;

  if new.status is distinct from old.status then
    valid_transition := case old.status
      when 'draft' then new.status in ('published', 'cancelled')
      when 'published' then new.status in ('paused', 'filled', 'in_progress', 'cancelled', 'expired')
      when 'paused' then new.status in ('published', 'cancelled', 'expired')
      when 'filled' then new.status in ('published', 'in_progress', 'cancelled', 'completed')
      when 'in_progress' then new.status in ('completed', 'cancelled')
      else false
    end;

    if not valid_transition
       and not is_backend
       and not (caller_role = 'authenticated' and public.current_user_is_admin()) then
      raise exception 'Invalid work post status transition from % to %', old.status, new.status
        using errcode = '22023';
    end if;

    if new.status = 'published' and old.published_at is null then
      new.published_at := timezone('utc', now());
    end if;

    if new.status in ('completed', 'cancelled', 'expired') then
      new.closed_at := coalesce(new.closed_at, timezone('utc', now()));
    elsif new.status in ('published', 'paused', 'filled', 'in_progress') then
      new.closed_at := null;
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_validate_work_post_write on public.work_posts;
create trigger trg_validate_work_post_write
  before insert or update on public.work_posts
  for each row
  execute function public.validate_work_post_write();

-- 6. Conditional PostGIS geography column, GiST index, and spatial work discovery RPC
do $work_spatial$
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
      'alter table public.work_posts add column if not exists location_geog %I.geography(Point, 4326)',
      postgis_schema
    );

    execute format($sync_wp$
      create or replace function public.sync_work_post_location_geog()
      returns trigger
      language plpgsql
      set search_path = public, %I
      as $trg$
      begin
        new.location_geog := st_setsrid(st_makepoint(new.longitude, new.latitude), 4326)::geography;
        return new;
      end;
      $trg$;
    $sync_wp$, postgis_schema);

    execute 'drop trigger if exists trg_work_posts_sync_location_geog on public.work_posts';
    execute '
      create trigger trg_work_posts_sync_location_geog
        before insert or update of latitude, longitude on public.work_posts
        for each row
        execute function public.sync_work_post_location_geog()
    ';

    execute 'create index if not exists idx_work_posts_location_geog on public.work_posts using gist (location_geog)';

    execute format($wp_rpc_postgis$
      create or replace function public.search_nearby_work_posts(
        center_lat double precision,
        center_lng double precision,
        radius_km double precision default 25,
        filter_work_categories text[] default null,
        filter_wage_type public.work_wage_type default null,
        limit_count integer default 12,
        offset_count integer default 0
      )
      returns table (
        id uuid,
        farmer_id uuid,
        farmer_name text,
        farmer_verified boolean,
        title text,
        description text,
        work_category text,
        required_workers integer,
        accepted_workers_count integer,
        start_date date,
        expected_duration_value integer,
        expected_duration_unit text,
        wage_type public.work_wage_type,
        wage_amount numeric,
        state text,
        district text,
        taluk text,
        village text,
        location_label text,
        approx_latitude double precision,
        approx_longitude double precision,
        approx_distance_km double precision,
        food_provided boolean,
        accommodation_provided boolean,
        food_accommodation_notes text,
        status public.work_post_status,
        my_application_id uuid,
        my_application_status public.work_application_status,
        created_at timestamptz,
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
          raise exception 'Authentication required for work discovery'
            using errcode = '42501';
        end if;

        select exists (
          select 1
          from public.profiles caller
          where caller.id = caller_id
            and caller.is_active = true
            and caller.role in ('labour', 'admin')
        ) into caller_allowed;

        if not caller_allowed then
          raise exception 'Unauthorized: only active labour accounts or admins can browse work posts'
            using errcode = '42501';
        end if;

        if center_lat is null or center_lng is null or center_lat < -90 or center_lat > 90 or center_lng < -180 or center_lng > 180 then
          raise exception 'Invalid center coordinates'
            using errcode = '22023';
        end if;

        clamped_radius_m := least(greatest(coalesce(radius_km, 25), 1), 200) * 1000.0;
        clamped_limit := least(greatest(coalesce(limit_count, 12), 1), 50);
        clamped_offset := greatest(coalesce(offset_count, 0), 0);
        search_point := st_setsrid(st_makepoint(center_lng, center_lat), 4326)::geography;

        return query
        with matching as (
          select
            wp.id,
            wp.farmer_id,
            fp.full_name as farmer_name,
            fp.role_verified as farmer_verified,
            wp.title,
            wp.description,
            wp.work_category,
            wp.required_workers,
            wp.accepted_workers_count,
            wp.start_date,
            wp.expected_duration_value,
            wp.expected_duration_unit,
            wp.wage_type,
            wp.wage_amount,
            wp.state,
            wp.district,
            wp.taluk,
            wp.village,
            wp.location_label,
            greatest(-89.9, least(89.9,
              round((wp.latitude / 0.015)::numeric, 0)::double precision * 0.015
              + (((hashtext(wp.id::text) %% 7) - 3)::double precision * 0.001)
            )) as approx_latitude,
            greatest(-179.9, least(179.9,
              round((wp.longitude / 0.015)::numeric, 0)::double precision * 0.015
              + ((((hashtext(wp.id::text || ':lng')) %% 7) - 3)::double precision * 0.001)
            )) as approx_longitude,
            st_distance(wp.location_geog, search_point) / 1000.0 as raw_distance_km,
            wp.food_provided,
            wp.accommodation_provided,
            wp.food_accommodation_notes,
            wp.status,
            wa.id as my_application_id,
            wa.status as my_application_status,
            wp.created_at
          from public.work_posts wp
          join public.profiles fp on fp.id = wp.farmer_id
          left join public.work_applications wa
            on wa.work_post_id = wp.id
           and wa.labour_id = caller_id
          where wp.status = 'published'
            and wp.accepted_workers_count < wp.required_workers
            and fp.is_active = true
            and st_dwithin(wp.location_geog, search_point, clamped_radius_m)
            and (
              filter_work_categories is null
              or cardinality(filter_work_categories) = 0
              or wp.work_category = any(filter_work_categories)
            )
            and (
              filter_wage_type is null
              or wp.wage_type = filter_wage_type
            )
        )
        select
          m.id,
          m.farmer_id,
          m.farmer_name,
          m.farmer_verified,
          m.title,
          m.description,
          m.work_category,
          m.required_workers,
          m.accepted_workers_count,
          m.start_date,
          m.expected_duration_value,
          m.expected_duration_unit,
          m.wage_type,
          m.wage_amount,
          m.state,
          m.district,
          m.taluk,
          m.village,
          m.location_label,
          m.approx_latitude,
          m.approx_longitude,
          greatest(0.5, (round((m.raw_distance_km * 2.0)::numeric, 0) / 2.0))::double precision as approx_distance_km,
          m.food_provided,
          m.accommodation_provided,
          m.food_accommodation_notes,
          m.status,
          m.my_application_id,
          m.my_application_status,
          m.created_at,
          count(*) over() as total_count
        from matching m
        order by m.raw_distance_km asc, m.start_date asc, m.id asc
        limit clamped_limit
        offset clamped_offset;
      end;
      $body$;
    $wp_rpc_postgis$, postgis_schema);
  else
    execute $wp_rpc_haversine$
      create or replace function public.search_nearby_work_posts(
        center_lat double precision,
        center_lng double precision,
        radius_km double precision default 25,
        filter_work_categories text[] default null,
        filter_wage_type public.work_wage_type default null,
        limit_count integer default 12,
        offset_count integer default 0
      )
      returns table (
        id uuid,
        farmer_id uuid,
        farmer_name text,
        farmer_verified boolean,
        title text,
        description text,
        work_category text,
        required_workers integer,
        accepted_workers_count integer,
        start_date date,
        expected_duration_value integer,
        expected_duration_unit text,
        wage_type public.work_wage_type,
        wage_amount numeric,
        state text,
        district text,
        taluk text,
        village text,
        location_label text,
        approx_latitude double precision,
        approx_longitude double precision,
        approx_distance_km double precision,
        food_provided boolean,
        accommodation_provided boolean,
        food_accommodation_notes text,
        status public.work_post_status,
        my_application_id uuid,
        my_application_status public.work_application_status,
        created_at timestamptz,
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
          raise exception 'Authentication required for work discovery'
            using errcode = '42501';
        end if;

        select exists (
          select 1
          from public.profiles caller
          where caller.id = caller_id
            and caller.is_active = true
            and caller.role in ('labour', 'admin')
        ) into caller_allowed;

        if not caller_allowed then
          raise exception 'Unauthorized: only active labour accounts or admins can browse work posts'
            using errcode = '42501';
        end if;

        if center_lat is null or center_lng is null or center_lat < -90 or center_lat > 90 or center_lng < -180 or center_lng > 180 then
          raise exception 'Invalid center coordinates'
            using errcode = '22023';
        end if;

        clamped_radius_km := least(greatest(coalesce(radius_km, 25), 1), 200);
        clamped_limit := least(greatest(coalesce(limit_count, 12), 1), 50);
        clamped_offset := greatest(coalesce(offset_count, 0), 0);
        lat_delta := clamped_radius_km / 111.045;
        lng_delta := clamped_radius_km / greatest(111.045 * cos(radians(center_lat)), 0.01);

        return query
        with candidates as (
          select
            wp.id,
            wp.farmer_id,
            fp.full_name as farmer_name,
            fp.role_verified as farmer_verified,
            wp.title,
            wp.description,
            wp.work_category,
            wp.required_workers,
            wp.accepted_workers_count,
            wp.start_date,
            wp.expected_duration_value,
            wp.expected_duration_unit,
            wp.wage_type,
            wp.wage_amount,
            wp.state,
            wp.district,
            wp.taluk,
            wp.village,
            wp.location_label,
            greatest(-89.9, least(89.9,
              round((wp.latitude / 0.015)::numeric, 0)::double precision * 0.015
              + (((hashtext(wp.id::text) %% 7) - 3)::double precision * 0.001)
            )) as approx_latitude,
            greatest(-179.9, least(179.9,
              round((wp.longitude / 0.015)::numeric, 0)::double precision * 0.015
              + ((((hashtext(wp.id::text || ':lng')) %% 7) - 3)::double precision * 0.001)
            )) as approx_longitude,
            (
              6371.0 * 2.0 * asin(
                least(1.0, sqrt(
                  power(sin(radians((wp.latitude - center_lat) / 2.0)), 2)
                  + cos(radians(center_lat)) * cos(radians(wp.latitude))
                  * power(sin(radians((wp.longitude - center_lng) / 2.0)), 2)
                ))
              )
            ) as raw_distance_km,
            wp.food_provided,
            wp.accommodation_provided,
            wp.food_accommodation_notes,
            wp.status,
            wa.id as my_application_id,
            wa.status as my_application_status,
            wp.created_at
          from public.work_posts wp
          join public.profiles fp on fp.id = wp.farmer_id
          left join public.work_applications wa
            on wa.work_post_id = wp.id
           and wa.labour_id = caller_id
          where wp.status = 'published'
            and wp.accepted_workers_count < wp.required_workers
            and fp.is_active = true
            and wp.latitude between (center_lat - lat_delta) and (center_lat + lat_delta)
            and wp.longitude between (center_lng - lng_delta) and (center_lng + lng_delta)
            and (
              filter_work_categories is null
              or cardinality(filter_work_categories) = 0
              or wp.work_category = any(filter_work_categories)
            )
            and (
              filter_wage_type is null
              or wp.wage_type = filter_wage_type
            )
        )
        select
          c.id,
          c.farmer_id,
          c.farmer_name,
          c.farmer_verified,
          c.title,
          c.description,
          c.work_category,
          c.required_workers,
          c.accepted_workers_count,
          c.start_date,
          c.expected_duration_value,
          c.expected_duration_unit,
          c.wage_type,
          c.wage_amount,
          c.state,
          c.district,
          c.taluk,
          c.village,
          c.location_label,
          c.approx_latitude,
          c.approx_longitude,
          greatest(0.5, (round((c.raw_distance_km * 2.0)::numeric, 0) / 2.0))::double precision as approx_distance_km,
          c.food_provided,
          c.accommodation_provided,
          c.food_accommodation_notes,
          c.status,
          c.my_application_id,
          c.my_application_status,
          c.created_at,
          count(*) over() as total_count
        from candidates c
        where c.raw_distance_km <= clamped_radius_km
        order by c.raw_distance_km asc, c.start_date asc, c.id asc
        limit clamped_limit
        offset clamped_offset;
      end;
      $body$;
    $wp_rpc_haversine$;
  end if;
end
$work_spatial$;

revoke all on function public.search_nearby_work_posts(
  double precision,
  double precision,
  double precision,
  text[],
  public.work_wage_type,
  integer,
  integer
) from public, anon;

grant execute on function public.search_nearby_work_posts(
  double precision,
  double precision,
  double precision,
  text[],
  public.work_wage_type,
  integer,
  integer
) to authenticated;

-- 7. Privacy-preserving detail accessor for a single work post
create or replace function public.get_work_post_detail(target_post_id uuid)
returns table (
  id uuid,
  farmer_id uuid,
  farmer_name text,
  farmer_verified boolean,
  title text,
  description text,
  work_category text,
  required_workers integer,
  accepted_workers_count integer,
  start_date date,
  expected_duration_value integer,
  expected_duration_unit text,
  wage_type public.work_wage_type,
  wage_amount numeric,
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
  image_paths text[],
  food_provided boolean,
  accommodation_provided boolean,
  food_accommodation_notes text,
  status public.work_post_status,
  created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  caller_id uuid := auth.uid();
  caller_is_admin boolean := public.current_user_is_admin();
  can_see_exact boolean := false;
  post_rec public.work_posts%rowtype;
begin
  if caller_id is null then
    raise exception 'Authentication required'
      using errcode = '42501';
  end if;

  select * into post_rec from public.work_posts wp where wp.id = target_post_id;
  if not found then
    return;
  end if;

  if post_rec.farmer_id <> caller_id and not caller_is_admin then
    if post_rec.status <> 'published' and not exists (
      select 1 from public.work_applications wa
      where wa.work_post_id = post_rec.id and wa.labour_id = caller_id
    ) then
      return;
    end if;
  end if;

  can_see_exact := (
    post_rec.farmer_id = caller_id
    or caller_is_admin
    or (
      post_rec.share_exact_location = true
      and exists (
        select 1 from public.work_applications wa
        where wa.work_post_id = post_rec.id
          and wa.labour_id = caller_id
          and wa.status = 'accepted'
      )
    )
  );

  return query
  select
    post_rec.id,
    post_rec.farmer_id,
    fp.full_name as farmer_name,
    fp.role_verified as farmer_verified,
    post_rec.title,
    post_rec.description,
    post_rec.work_category,
    post_rec.required_workers,
    post_rec.accepted_workers_count,
    post_rec.start_date,
    post_rec.expected_duration_value,
    post_rec.expected_duration_unit,
    post_rec.wage_type,
    post_rec.wage_amount,
    post_rec.state,
    post_rec.district,
    post_rec.taluk,
    post_rec.village,
    post_rec.location_label,
    greatest(-89.9, least(89.9,
      round((post_rec.latitude / 0.015)::numeric, 0)::double precision * 0.015
      + (((hashtext(post_rec.id::text) % 7) - 3)::double precision * 0.001)
    )) as approx_latitude,
    greatest(-179.9, least(179.9,
      round((post_rec.longitude / 0.015)::numeric, 0)::double precision * 0.015
      + ((((hashtext(post_rec.id::text || ':lng')) % 7) - 3)::double precision * 0.001)
    )) as approx_longitude,
    case when can_see_exact then post_rec.latitude else null end as exact_latitude,
    case when can_see_exact then post_rec.longitude else null end as exact_longitude,
    can_see_exact as location_is_exact,
    post_rec.image_paths,
    post_rec.food_provided,
    post_rec.accommodation_provided,
    post_rec.food_accommodation_notes,
    post_rec.status,
    post_rec.created_at
  from public.profiles fp
  where fp.id = post_rec.farmer_id;
end;
$$;

revoke all on function public.get_work_post_detail(uuid) from public, anon;
grant execute on function public.get_work_post_detail(uuid) to authenticated;

-- 8. Atomic transactional RPCs for Labour Applications & Anti-Overbooking
create or replace function public.apply_for_work_post(
  target_post_id uuid,
  applicant_note text default null,
  applicant_wage_override numeric default null
)
returns public.work_applications
language plpgsql
security definer
set search_path = public
as $$
declare
  caller_id uuid := auth.uid();
  caller_role public.user_role;
  caller_active boolean;
  post_rec public.work_posts%rowtype;
  created_app public.work_applications%rowtype;
begin
  if caller_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  select role, is_active into caller_role, caller_active
  from public.profiles where id = caller_id;

  if not found or not caller_active or caller_role <> 'labour' then
    raise exception 'Unauthorized: only active labour accounts can apply for work'
      using errcode = '42501';
  end if;

  select * into post_rec
  from public.work_posts
  where id = target_post_id
  for update;

  if not found then
    raise exception 'Work post not found' using errcode = 'P0002';
  end if;

  if post_rec.farmer_id = caller_id then
    raise exception 'Cannot apply to your own work post' using errcode = '22023';
  end if;

  if post_rec.status <> 'published' then
    raise exception 'Work post is not open for applications (status: %)', post_rec.status
      using errcode = '22023';
  end if;

  if post_rec.accepted_workers_count >= post_rec.required_workers then
    raise exception 'All worker slots are already filled'
      using errcode = '23514';
  end if;

  if exists (
    select 1 from public.work_applications
    where work_post_id = target_post_id and labour_id = caller_id
  ) then
    raise exception 'Duplicate application: you have already applied for this work post'
      using errcode = '23505';
  end if;

  insert into public.work_applications (
    work_post_id,
    labour_id,
    status,
    cover_note,
    expected_wage_override
  )
  values (
    target_post_id,
    caller_id,
    'pending',
    nullif(trim(coalesce(applicant_note, '')), ''),
    applicant_wage_override
  )
  returning * into created_app;

  return created_app;
end;
$$;

revoke all on function public.apply_for_work_post(uuid, text, numeric) from public, anon;
grant execute on function public.apply_for_work_post(uuid, text, numeric) to authenticated;

create or replace function public.withdraw_work_application(
  target_application_id uuid
)
returns public.work_applications
language plpgsql
security definer
set search_path = public
as $$
declare
  caller_id uuid := auth.uid();
  app_rec public.work_applications%rowtype;
  post_rec public.work_posts%rowtype;
  updated_app public.work_applications%rowtype;
begin
  if caller_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  select * into app_rec
  from public.work_applications
  where id = target_application_id
  for update;

  if not found then
    raise exception 'Application not found' using errcode = 'P0002';
  end if;

  if app_rec.labour_id <> caller_id and not public.current_user_is_admin() then
    raise exception 'Unauthorized: cannot withdraw another user application'
      using errcode = '42501';
  end if;

  select * into post_rec
  from public.work_posts
  where id = app_rec.work_post_id
  for update;

  if app_rec.status not in ('pending', 'accepted') then
    raise exception 'Cannot withdraw application in status: %', app_rec.status
      using errcode = '22023';
  end if;

  if post_rec.status in ('in_progress', 'completed', 'cancelled', 'expired') then
    raise exception 'Withdrawal is closed once work post is %', post_rec.status
      using errcode = '22023';
  end if;

  if exists (
    select 1 from public.work_bookings wb
    where wb.application_id = app_rec.id
      and wb.status in ('in_progress', 'completed')
  ) then
    raise exception 'Cannot withdraw application with an active or completed booking'
      using errcode = '22023';
  end if;

  if app_rec.status = 'accepted' then
    update public.work_posts
    set
      accepted_workers_count = greatest(0, accepted_workers_count - 1),
      status = case
        when status = 'filled' and greatest(0, accepted_workers_count - 1) < required_workers
          then 'published'::public.work_post_status
        else status
      end
    where id = post_rec.id;

    update public.work_bookings
    set status = 'cancelled'
    where application_id = app_rec.id
      and status = 'confirmed';
  end if;

  update public.work_applications
  set
    status = 'withdrawn',
    withdrawn_at = timezone('utc', now())
  where id = app_rec.id
  returning * into updated_app;

  return updated_app;
end;
$$;

revoke all on function public.withdraw_work_application(uuid) from public, anon;
grant execute on function public.withdraw_work_application(uuid) to authenticated;

create or replace function public.decide_work_application(
  target_application_id uuid,
  next_status public.work_application_status,
  decision_text text default null
)
returns public.work_applications
language plpgsql
security definer
set search_path = public
as $$
declare
  caller_id uuid := auth.uid();
  app_rec public.work_applications%rowtype;
  post_rec public.work_posts%rowtype;
  updated_app public.work_applications%rowtype;
  new_count integer;
begin
  if caller_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  select * into app_rec
  from public.work_applications
  where id = target_application_id
  for update;

  if not found then
    raise exception 'Application not found' using errcode = 'P0002';
  end if;

  select * into post_rec
  from public.work_posts
  where id = app_rec.work_post_id
  for update;

  if post_rec.farmer_id <> caller_id and not public.current_user_is_admin() then
    raise exception 'Unauthorized: only the owning farmer can manage this application'
      using errcode = '42501';
  end if;

  if next_status = 'withdrawn' then
    raise exception 'Invalid decision status: withdrawn can only be triggered by applicant'
      using errcode = '22023';
  end if;

  if app_rec.status = 'withdrawn' then
    raise exception 'Cannot modify an already withdrawn application'
      using errcode = '22023';
  end if;

  if app_rec.status = next_status then
    return app_rec;
  end if;

  if post_rec.status in ('completed', 'cancelled', 'expired') then
    raise exception 'Cannot alter application decisions once work post is %', post_rec.status
      using errcode = '22023';
  end if;

  -- Pending -> Accepted (atomic overbooking prevention)
  if app_rec.status = 'pending' and next_status = 'accepted' then
    if post_rec.status not in ('published', 'paused') then
      raise exception 'Work post must be published or paused to accept applicants'
        using errcode = '22023';
    end if;

    if post_rec.accepted_workers_count >= post_rec.required_workers then
      raise exception 'Worker capacity reached (% / %)', post_rec.accepted_workers_count, post_rec.required_workers
        using errcode = '23514';
    end if;

    new_count := post_rec.accepted_workers_count + 1;
    update public.work_posts
    set
      accepted_workers_count = new_count,
      status = case
        when new_count >= required_workers and status = 'published'
          then 'filled'::public.work_post_status
        else status
      end
    where id = post_rec.id;

  -- Accepted -> Pending or Rejected (cancel prior acceptance when permitted)
  elsif app_rec.status = 'accepted' and next_status in ('pending', 'rejected') then
    if exists (
      select 1 from public.work_bookings wb
      where wb.application_id = app_rec.id
        and wb.status in ('in_progress', 'completed')
    ) then
      raise exception 'Cannot cancel acceptance after booking is in progress or completed'
        using errcode = '22023';
    end if;

    new_count := greatest(0, post_rec.accepted_workers_count - 1);
    update public.work_posts
    set
      accepted_workers_count = new_count,
      status = case
        when status = 'filled' and new_count < required_workers
          then 'published'::public.work_post_status
        else status
      end
    where id = post_rec.id;

    update public.work_bookings
    set status = 'cancelled'
    where application_id = app_rec.id
      and status = 'confirmed';

  -- Pending -> Rejected or Rejected -> Pending
  elsif (app_rec.status = 'pending' and next_status = 'rejected')
     or (app_rec.status = 'rejected' and next_status = 'pending') then
    null;
  else
    raise exception 'Invalid application transition from % to %', app_rec.status, next_status
      using errcode = '22023';
  end if;

  update public.work_applications
  set
    status = next_status,
    decision_note = coalesce(nullif(trim(coalesce(decision_text, '')), ''), decision_note),
    reviewed_by = caller_id,
    reviewed_at = timezone('utc', now())
  where id = app_rec.id
  returning * into updated_app;

  return updated_app;
end;
$$;

revoke all on function public.decide_work_application(uuid, public.work_application_status, text) from public, anon;
grant execute on function public.decide_work_application(uuid, public.work_application_status, text) to authenticated;

create or replace function public.create_booking_from_application(
  target_application_id uuid,
  booking_notes text default null
)
returns public.work_bookings
language plpgsql
security definer
set search_path = public
as $$
declare
  caller_id uuid := auth.uid();
  app_rec public.work_applications%rowtype;
  post_rec public.work_posts%rowtype;
  created_booking public.work_bookings%rowtype;
begin
  if caller_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  select * into app_rec
  from public.work_applications
  where id = target_application_id
  for update;

  if not found then
    raise exception 'Application not found' using errcode = 'P0002';
  end if;

  select * into post_rec
  from public.work_posts
  where id = app_rec.work_post_id
  for update;

  if post_rec.farmer_id <> caller_id and not public.current_user_is_admin() then
    raise exception 'Unauthorized: only the owning farmer can create a booking'
      using errcode = '42501';
  end if;

  if app_rec.status <> 'accepted' then
    raise exception 'Only accepted applications can be converted into a booking'
      using errcode = '22023';
  end if;

  if post_rec.status not in ('published', 'filled', 'in_progress') then
    raise exception 'Cannot create booking when work post is %', post_rec.status
      using errcode = '22023';
  end if;

  if exists (
    select 1 from public.work_bookings
    where application_id = app_rec.id
      and status <> 'cancelled'
  ) then
    raise exception 'Booking already exists for this application'
      using errcode = '23505';
  end if;

  insert into public.work_bookings (
    work_post_id,
    application_id,
    farmer_id,
    labour_id,
    status,
    scheduled_start_date,
    agreed_wage_type,
    agreed_wage_amount,
    notes
  )
  values (
    post_rec.id,
    app_rec.id,
    post_rec.farmer_id,
    app_rec.labour_id,
    'confirmed',
    post_rec.start_date,
    post_rec.wage_type,
    coalesce(app_rec.expected_wage_override, post_rec.wage_amount),
    nullif(trim(coalesce(booking_notes, '')), '')
  )
  on conflict (application_id) do update
    set
      status = 'confirmed',
      scheduled_start_date = excluded.scheduled_start_date,
      agreed_wage_type = excluded.agreed_wage_type,
      agreed_wage_amount = excluded.agreed_wage_amount,
      notes = coalesce(excluded.notes, public.work_bookings.notes)
  returning * into created_booking;

  return created_booking;
end;
$$;

revoke all on function public.create_booking_from_application(uuid, text) from public, anon;
grant execute on function public.create_booking_from_application(uuid, text) to authenticated;

-- 8b. Secure farmer-scoped applicant view & labour-scoped my-applications view
create or replace function public.get_applications_for_work_post(target_post_id uuid)
returns table (
  application_id uuid,
  work_post_id uuid,
  labour_id uuid,
  status public.work_application_status,
  cover_note text,
  expected_wage_override numeric,
  decision_note text,
  reviewed_at timestamptz,
  withdrawn_at timestamptz,
  created_at timestamptz,
  applicant_name text,
  applicant_verified boolean,
  applicant_district text,
  applicant_taluk text,
  applicant_village text,
  applicant_phone text,
  work_categories text[],
  skills text[],
  experience_years integer,
  availability_status text,
  expected_wage_amount integer,
  expected_wage_unit text,
  work_description text,
  booking_id uuid,
  booking_status public.booking_status,
  booking_wage_amount numeric
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  caller_id uuid := auth.uid();
  post_owner_id uuid;
begin
  if caller_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  select wp.farmer_id into post_owner_id
  from public.work_posts wp
  where wp.id = target_post_id;

  if not found then
    return;
  end if;

  if post_owner_id <> caller_id and not public.current_user_is_admin() then
    raise exception 'Unauthorized: only the owning farmer can view applications'
      using errcode = '42501';
  end if;

  return query
  select
    wa.id as application_id,
    wa.work_post_id,
    wa.labour_id,
    wa.status,
    wa.cover_note,
    wa.expected_wage_override,
    wa.decision_note,
    wa.reviewed_at,
    wa.withdrawn_at,
    wa.created_at,
    lp_prof.full_name as applicant_name,
    lp_prof.role_verified as applicant_verified,
    lp_prof.district as applicant_district,
    lp_prof.taluk as applicant_taluk,
    lp_prof.village as applicant_village,
    case when wa.status = 'accepted' then lp_prof.phone else null end as applicant_phone,
    coalesce(lp.work_categories, '{}') as work_categories,
    coalesce(lp.skills, '{}') as skills,
    coalesce(lp.experience_years, 0) as experience_years,
    coalesce(lp.availability_status, 'available') as availability_status,
    lp.expected_wage_amount,
    coalesce(lp.expected_wage_unit, 'per_day') as expected_wage_unit,
    lp.work_description,
    wb.id as booking_id,
    wb.status as booking_status,
    wb.agreed_wage_amount as booking_wage_amount
  from public.work_applications wa
  join public.profiles lp_prof on lp_prof.id = wa.labour_id
  left join public.labour_profiles lp on lp.user_id = wa.labour_id
  left join public.work_bookings wb on wb.application_id = wa.id
  where wa.work_post_id = target_post_id
  order by
    case wa.status
      when 'pending' then 0
      when 'accepted' then 1
      when 'rejected' then 2
      else 3
    end asc,
    wa.created_at desc;
end;
$$;

revoke all on function public.get_applications_for_work_post(uuid) from public, anon;
grant execute on function public.get_applications_for_work_post(uuid) to authenticated;

create or replace function public.get_my_labour_applications()
returns table (
  application_id uuid,
  work_post_id uuid,
  status public.work_application_status,
  cover_note text,
  expected_wage_override numeric,
  decision_note text,
  reviewed_at timestamptz,
  withdrawn_at timestamptz,
  created_at timestamptz,
  post_title text,
  post_category text,
  post_status public.work_post_status,
  start_date date,
  expected_duration_value integer,
  expected_duration_unit text,
  wage_type public.work_wage_type,
  wage_amount numeric,
  district text,
  taluk text,
  village text,
  farmer_name text,
  farmer_verified boolean,
  booking_id uuid,
  booking_status public.booking_status,
  booking_wage_amount numeric
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  caller_id uuid := auth.uid();
  caller_role public.user_role;
begin
  if caller_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  select p.role into caller_role from public.profiles p where p.id = caller_id;
  if caller_role not in ('labour', 'admin') then
    raise exception 'Unauthorized: only labour accounts can view their applications'
      using errcode = '42501';
  end if;

  return query
  select
    wa.id as application_id,
    wa.work_post_id,
    wa.status,
    wa.cover_note,
    wa.expected_wage_override,
    wa.decision_note,
    wa.reviewed_at,
    wa.withdrawn_at,
    wa.created_at,
    wp.title as post_title,
    wp.work_category as post_category,
    wp.status as post_status,
    wp.start_date,
    wp.expected_duration_value,
    wp.expected_duration_unit,
    wp.wage_type,
    wp.wage_amount,
    wp.district,
    wp.taluk,
    wp.village,
    fp.full_name as farmer_name,
    fp.role_verified as farmer_verified,
    wb.id as booking_id,
    wb.status as booking_status,
    wb.agreed_wage_amount as booking_wage_amount
  from public.work_applications wa
  join public.work_posts wp on wp.id = wa.work_post_id
  join public.profiles fp on fp.id = wp.farmer_id
  left join public.work_bookings wb on wb.application_id = wa.id
  where wa.labour_id = caller_id
  order by wa.created_at desc;
end;
$$;

revoke all on function public.get_my_labour_applications() from public, anon;
grant execute on function public.get_my_labour_applications() to authenticated;

-- 9. Strict Row Level Security policies
alter table public.work_posts enable row level security;
alter table public.work_posts force row level security;

revoke all on public.work_posts from anon, authenticated;
grant select, insert, update, delete on public.work_posts to authenticated;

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
      and exists (
        select 1 from public.work_applications wa
        where wa.work_post_id = id
          and wa.labour_id = auth.uid()
          and wa.status = 'accepted'
      )
    )
  );

drop policy if exists "Active farmers can create own work posts" on public.work_posts;
create policy "Active farmers can create own work posts"
  on public.work_posts
  for insert
  to authenticated
  with check (
    auth.uid() = farmer_id
    and exists (
      select 1 from public.profiles p
      where p.id = auth.uid()
        and p.role = 'farmer'
        and p.is_active = true
    )
  );

drop policy if exists "Owning farmers can update own work posts" on public.work_posts;
create policy "Owning farmers can update own work posts"
  on public.work_posts
  for update
  to authenticated
  using (auth.uid() = farmer_id or public.current_user_is_admin())
  with check (
    (
      auth.uid() = farmer_id
      and exists (
        select 1 from public.profiles p
        where p.id = auth.uid()
          and p.role = 'farmer'
          and p.is_active = true
      )
    )
    or public.current_user_is_admin()
  );

drop policy if exists "Owning farmers can delete draft work posts" on public.work_posts;
create policy "Owning farmers can delete draft work posts"
  on public.work_posts
  for delete
  to authenticated
  using (
    (auth.uid() = farmer_id and status = 'draft' and accepted_workers_count = 0)
    or public.current_user_is_admin()
  );

-- Work applications RLS (mutations handled strictly through atomic RPCs)
alter table public.work_applications enable row level security;
alter table public.work_applications force row level security;

revoke all on public.work_applications from anon, authenticated;
grant select on public.work_applications to authenticated;

drop policy if exists "Applicants and post owners can view applications" on public.work_applications;
create policy "Applicants and post owners can view applications"
  on public.work_applications
  for select
  to authenticated
  using (
    auth.uid() = labour_id
    or exists (
      select 1 from public.work_posts wp
      where wp.id = work_post_id
        and wp.farmer_id = auth.uid()
    )
    or public.current_user_is_admin()
  );

-- Work bookings RLS (mutations handled strictly through atomic RPCs)
alter table public.work_bookings enable row level security;
alter table public.work_bookings force row level security;

revoke all on public.work_bookings from anon, authenticated;
grant select on public.work_bookings to authenticated;

drop policy if exists "Farmers and booked workers can view bookings" on public.work_bookings;
create policy "Farmers and booked workers can view bookings"
  on public.work_bookings
  for select
  to authenticated
  using (
    auth.uid() = farmer_id
    or auth.uid() = labour_id
    or public.current_user_is_admin()
  );

-- 10. Private work-images Storage bucket & RLS policies
do $$
begin
  if exists (
    select 1 from information_schema.tables
    where table_schema = 'storage' and table_name = 'buckets'
  ) then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values (
      'work-images',
      'work-images',
      false,
      5242880,
      array['image/jpeg', 'image/png', 'image/webp']
    )
    on conflict (id) do update
    set
      public = false,
      file_size_limit = 5242880,
      allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];
  end if;
end
$$;

do $$
begin
  if exists (
    select 1 from information_schema.tables
    where table_schema = 'storage' and table_name = 'objects'
  ) then
    execute 'drop policy if exists "Farmers can upload own work images" on storage.objects';
    execute $pol$
      create policy "Farmers can upload own work images"
        on storage.objects
        for insert
        to authenticated
        with check (
          bucket_id = 'work-images'
          and (storage.foldername(name))[1] = auth.uid()::text
          and exists (
            select 1 from public.profiles p
            where p.id = auth.uid() and p.role in ('farmer', 'admin') and p.is_active = true
          )
        )
    $pol$;

    execute 'drop policy if exists "Authenticated users can view permitted work images" on storage.objects';
    execute $pol$
      create policy "Authenticated users can view permitted work images"
        on storage.objects
        for select
        to authenticated
        using (
          bucket_id = 'work-images'
          and (
            (storage.foldername(name))[1] = auth.uid()::text
            or public.current_user_is_admin()
            or exists (
              select 1 from public.work_posts wp
              where wp.status = 'published'
                and name = any(wp.image_paths)
            )
          )
        )
    $pol$;

    execute 'drop policy if exists "Farmers can delete own work images" on storage.objects';
    execute $pol$
      create policy "Farmers can delete own work images"
        on storage.objects
        for delete
        to authenticated
        using (
          bucket_id = 'work-images'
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
