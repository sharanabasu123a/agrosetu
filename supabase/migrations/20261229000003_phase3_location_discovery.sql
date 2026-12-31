-- Phase 3: Agro Setu Location Discovery System (PostGIS / Spatial Index + Privacy-Safe Labour Discovery RPC)
-- Fixed stack: Supabase PostgreSQL

begin;

-- 1. Discovery indexes for eligible labour profiles & regional filters
create index if not exists idx_profiles_discoverable_labour
  on public.profiles (role, is_active, latitude, longitude)
  where role = 'labour'
    and is_active = true
    and latitude is not null
    and longitude is not null;

create index if not exists idx_profiles_region_hierarchy
  on public.profiles (state, district, taluk, village)
  where is_active = true;

-- 2. Enable PostGIS when supported by the PostgreSQL instance
do $postgis_init$
begin
  if exists (select 1 from pg_available_extensions where name = 'postgis') then
    create extension if not exists postgis with schema extensions;
  end if;
exception
  when others then
    raise notice 'PostGIS extension could not be enabled; falling back to indexed bounding-box + Haversine.';
end
$postgis_init$;

-- 3. Conditionally configure PostGIS geography column, GiST index, sync trigger, and search RPC
-- Falls back cleanly to indexed lat/lng bounding-box + Haversine when PostGIS is unavailable.
do $spatial_setup$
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
      'alter table public.profiles add column if not exists location_geog %I.geography(Point, 4326)',
      postgis_schema
    );

    execute format($sync_fn$
      create or replace function public.sync_profile_location_geog()
      returns trigger
      language plpgsql
      set search_path = public, %I
      as $trg$
      begin
        if new.latitude is not null and new.longitude is not null then
          new.location_geog := st_setsrid(st_makepoint(new.longitude, new.latitude), 4326)::geography;
        else
          new.location_geog := null;
        end if;
        return new;
      end;
      $trg$;
    $sync_fn$, postgis_schema);

    execute 'drop trigger if exists trg_profiles_sync_location_geog on public.profiles';
    execute '
      create trigger trg_profiles_sync_location_geog
        before insert or update of latitude, longitude on public.profiles
        for each row
        execute function public.sync_profile_location_geog()
    ';

    execute format('
      update public.profiles
      set location_geog = case
        when latitude is not null and longitude is not null
          then %1$I.st_setsrid(%1$I.st_makepoint(longitude, latitude), 4326)::%1$I.geography
        else null
      end
      where (latitude is not null and location_geog is null)
         or (latitude is null and location_geog is not null)
    ', postgis_schema);

    execute 'create index if not exists idx_profiles_location_geog on public.profiles using gist (location_geog)';

    execute format($rpc_postgis$
      create or replace function public.search_nearby_labour(
        center_lat double precision,
        center_lng double precision,
        radius_km double precision default 25,
        filter_work_categories text[] default null,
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
        user_id uuid,
        full_name text,
        state text,
        district text,
        taluk text,
        village text,
        service_radius_km integer,
        role_verified boolean,
        approx_latitude double precision,
        approx_longitude double precision,
        approx_distance_km double precision,
        location_precision text,
        work_categories text[],
        skills text[],
        experience_years integer,
        availability_status text,
        available_days text[],
        preferred_work_locations text[],
        expected_wage_amount integer,
        expected_wage_unit text,
        work_description text,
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
          raise exception 'Authentication required for labour discovery'
            using errcode = '42501';
        end if;

        select exists (
          select 1
          from public.profiles caller
          where caller.id = caller_id
            and caller.is_active = true
            and caller.role in ('farmer', 'admin')
        ) into caller_allowed;

        if not caller_allowed then
          raise exception 'Unauthorized: only active farmers or admins can search nearby labour'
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
            p.id as user_id,
            p.full_name,
            p.state,
            p.district,
            p.taluk,
            p.village,
            p.service_radius_km,
            p.role_verified,
            -- Quantize to ~1.6 km public grid + deterministic hash offset so exact private coordinates are never exposed
            greatest(-89.9, least(89.9,
              round((p.latitude / 0.015)::numeric, 0)::double precision * 0.015
              + (((hashtext(p.id::text) %% 7) - 3)::double precision * 0.001)
            )) as approx_latitude,
            greatest(-179.9, least(179.9,
              round((p.longitude / 0.015)::numeric, 0)::double precision * 0.015
              + ((((hashtext(p.id::text || ':lng')) %% 7) - 3)::double precision * 0.001)
            )) as approx_longitude,
            st_distance(p.location_geog, search_point) / 1000.0 as raw_distance_km,
            case when p.share_exact_location then 'shared_area' else 'approximate' end as location_precision,
            lp.work_categories,
            lp.skills,
            lp.experience_years,
            lp.availability_status,
            lp.available_days,
            lp.preferred_work_locations,
            lp.expected_wage_amount,
            lp.expected_wage_unit,
            lp.work_description
          from public.profiles p
          join public.labour_profiles lp on lp.user_id = p.id
          where p.role = 'labour'
            and p.is_active = true
            and p.location_geog is not null
            and cardinality(lp.work_categories) > 0
            and lp.availability_status <> 'unavailable'
            and st_dwithin(p.location_geog, search_point, clamped_radius_m)
            and (
              filter_work_categories is null
              or cardinality(filter_work_categories) = 0
              or lp.work_categories && filter_work_categories
            )
            and (
              filter_availability is null
              or filter_availability = ''
              or lp.availability_status = filter_availability
            )
            and (
              coalesce(filter_verified_only, false) = false
              or p.role_verified = true
            )
            and (
              filter_state is null
              or filter_state = ''
              or lower(coalesce(p.state, '')) = lower(trim(filter_state))
            )
            and (
              filter_district is null
              or filter_district = ''
              or lower(coalesce(p.district, '')) = lower(trim(filter_district))
            )
            and (
              filter_taluk is null
              or filter_taluk = ''
              or lower(coalesce(p.taluk, '')) = lower(trim(filter_taluk))
            )
            and (
              filter_village is null
              or filter_village = ''
              or lower(coalesce(p.village, '')) like ('%%' || lower(trim(filter_village)) || '%%')
            )
        )
        select
          m.user_id,
          m.full_name,
          m.state,
          m.district,
          m.taluk,
          m.village,
          m.service_radius_km,
          m.role_verified,
          m.approx_latitude,
          m.approx_longitude,
          greatest(0.5, (round((m.raw_distance_km * 2.0)::numeric, 0) / 2.0))::double precision as approx_distance_km,
          m.location_precision,
          m.work_categories,
          m.skills,
          m.experience_years,
          m.availability_status,
          m.available_days,
          m.preferred_work_locations,
          m.expected_wage_amount,
          m.expected_wage_unit,
          m.work_description,
          count(*) over() as total_count
        from matching m
        order by m.raw_distance_km asc, m.role_verified desc, m.user_id asc
        limit clamped_limit
        offset clamped_offset;
      end;
      $body$;
    $rpc_postgis$, postgis_schema);
  else
    execute $rpc_haversine$
      create or replace function public.search_nearby_labour(
        center_lat double precision,
        center_lng double precision,
        radius_km double precision default 25,
        filter_work_categories text[] default null,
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
        user_id uuid,
        full_name text,
        state text,
        district text,
        taluk text,
        village text,
        service_radius_km integer,
        role_verified boolean,
        approx_latitude double precision,
        approx_longitude double precision,
        approx_distance_km double precision,
        location_precision text,
        work_categories text[],
        skills text[],
        experience_years integer,
        availability_status text,
        available_days text[],
        preferred_work_locations text[],
        expected_wage_amount integer,
        expected_wage_unit text,
        work_description text,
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
          raise exception 'Authentication required for labour discovery'
            using errcode = '42501';
        end if;

        select exists (
          select 1
          from public.profiles caller
          where caller.id = caller_id
            and caller.is_active = true
            and caller.role in ('farmer', 'admin')
        ) into caller_allowed;

        if not caller_allowed then
          raise exception 'Unauthorized: only active farmers or admins can search nearby labour'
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
            p.id as user_id,
            p.full_name,
            p.state,
            p.district,
            p.taluk,
            p.village,
            p.service_radius_km,
            p.role_verified,
            greatest(-89.9, least(89.9,
              round((p.latitude / 0.015)::numeric, 0)::double precision * 0.015
              + (((hashtext(p.id::text) % 7) - 3)::double precision * 0.001)
            )) as approx_latitude,
            greatest(-179.9, least(179.9,
              round((p.longitude / 0.015)::numeric, 0)::double precision * 0.015
              + ((((hashtext(p.id::text || ':lng')) % 7) - 3)::double precision * 0.001)
            )) as approx_longitude,
            (
              6371.0 * 2.0 * asin(
                least(1.0, sqrt(
                  power(sin(radians((p.latitude - center_lat) / 2.0)), 2)
                  + cos(radians(center_lat)) * cos(radians(p.latitude))
                  * power(sin(radians((p.longitude - center_lng) / 2.0)), 2)
                ))
              )
            ) as raw_distance_km,
            case when p.share_exact_location then 'shared_area' else 'approximate' end as location_precision,
            lp.work_categories,
            lp.skills,
            lp.experience_years,
            lp.availability_status,
            lp.available_days,
            lp.preferred_work_locations,
            lp.expected_wage_amount,
            lp.expected_wage_unit,
            lp.work_description
          from public.profiles p
          join public.labour_profiles lp on lp.user_id = p.id
          where p.role = 'labour'
            and p.is_active = true
            and p.latitude between (center_lat - lat_delta) and (center_lat + lat_delta)
            and p.longitude between (center_lng - lng_delta) and (center_lng + lng_delta)
            and cardinality(lp.work_categories) > 0
            and lp.availability_status <> 'unavailable'
            and (
              filter_work_categories is null
              or cardinality(filter_work_categories) = 0
              or lp.work_categories && filter_work_categories
            )
            and (
              filter_availability is null
              or filter_availability = ''
              or lp.availability_status = filter_availability
            )
            and (
              coalesce(filter_verified_only, false) = false
              or p.role_verified = true
            )
            and (
              filter_state is null
              or filter_state = ''
              or lower(coalesce(p.state, '')) = lower(trim(filter_state))
            )
            and (
              filter_district is null
              or filter_district = ''
              or lower(coalesce(p.district, '')) = lower(trim(filter_district))
            )
            and (
              filter_taluk is null
              or filter_taluk = ''
              or lower(coalesce(p.taluk, '')) = lower(trim(filter_taluk))
            )
            and (
              filter_village is null
              or filter_village = ''
              or lower(coalesce(p.village, '')) like ('%' || lower(trim(filter_village)) || '%')
            )
        )
        select
          c.user_id,
          c.full_name,
          c.state,
          c.district,
          c.taluk,
          c.village,
          c.service_radius_km,
          c.role_verified,
          c.approx_latitude,
          c.approx_longitude,
          greatest(0.5, (round((c.raw_distance_km * 2.0)::numeric, 0) / 2.0))::double precision as approx_distance_km,
          c.location_precision,
          c.work_categories,
          c.skills,
          c.experience_years,
          c.availability_status,
          c.available_days,
          c.preferred_work_locations,
          c.expected_wage_amount,
          c.expected_wage_unit,
          c.work_description,
          count(*) over() as total_count
        from candidates c
        where c.raw_distance_km <= clamped_radius_km
        order by c.raw_distance_km asc, c.role_verified desc, c.user_id asc
        limit clamped_limit
        offset clamped_offset;
      end;
      $body$;
    $rpc_haversine$;
  end if;
end
$spatial_setup$;

revoke all on function public.search_nearby_labour(
  double precision,
  double precision,
  double precision,
  text[],
  text,
  boolean,
  text,
  text,
  text,
  text,
  integer,
  integer
) from public, anon;

grant execute on function public.search_nearby_labour(
  double precision,
  double precision,
  double precision,
  text[],
  text,
  boolean,
  text,
  text,
  text,
  text,
  integer,
  integer
) to authenticated;

commit;
