-- Phase 5 (Part 2): Booking Lifecycle, Terms, Concurrency Locks, Events & Deduped Notifications
-- Fixed stack: Supabase PostgreSQL + SSR + RLS + Realtime

begin;

-- 1. Extend public.work_bookings cleanly (reusing Phase 4 table without duplication)
alter table public.work_bookings
  alter column status set default 'pending_confirmation';

alter table public.work_bookings
  add column if not exists worker_count integer not null default 1 check (worker_count between 1 and 500),
  add column if not exists agreed_duration_value integer check (agreed_duration_value is null or (agreed_duration_value between 1 and 365)),
  add column if not exists agreed_duration_unit text check (agreed_duration_unit is null or agreed_duration_unit in ('hours', 'days', 'weeks')),
  add column if not exists agreed_terms text check (agreed_terms is null or char_length(trim(agreed_terms)) <= 1000),
  add column if not exists farmer_confirmed_at timestamptz,
  add column if not exists labour_confirmed_at timestamptz,
  add column if not exists confirmed_at timestamptz,
  add column if not exists confirmed_by uuid references public.profiles(id) on delete set null,
  add column if not exists started_at timestamptz,
  add column if not exists started_by uuid references public.profiles(id) on delete set null,
  add column if not exists completed_at timestamptz,
  add column if not exists completed_by uuid references public.profiles(id) on delete set null,
  add column if not exists cancelled_at timestamptz,
  add column if not exists cancelled_by uuid references public.profiles(id) on delete set null,
  add column if not exists cancellation_reason text check (cancellation_reason is null or char_length(trim(cancellation_reason)) <= 500),
  add column if not exists disputed_at timestamptz,
  add column if not exists disputed_by uuid references public.profiles(id) on delete set null,
  add column if not exists dispute_reason text check (dispute_reason is null or char_length(trim(dispute_reason)) <= 500),
  add column if not exists status_version integer not null default 1 check (status_version >= 1);

-- Backfill Phase 4 rows cleanly
update public.work_bookings wb
set
  agreed_duration_value = coalesce(wb.agreed_duration_value, wp.expected_duration_value),
  agreed_duration_unit = coalesce(wb.agreed_duration_unit, wp.expected_duration_unit),
  agreed_terms = coalesce(
    wb.agreed_terms,
    nullif(
      trim(
        concat_ws(
          '; ',
          case when wp.food_provided then 'Food provided' else 'No food provided' end,
          case when wp.accommodation_provided then 'Accommodation provided' else 'No accommodation provided' end,
          wp.food_accommodation_notes,
          wb.notes
        )
      ),
      ''
    )
  ),
  farmer_confirmed_at = case
    when wb.status in ('confirmed', 'in_progress', 'completed') and wb.farmer_confirmed_at is null
      then wb.created_at
    else wb.farmer_confirmed_at
  end,
  labour_confirmed_at = case
    when wb.status in ('confirmed', 'in_progress', 'completed') and wb.labour_confirmed_at is null
      then wb.created_at
    else wb.labour_confirmed_at
  end,
  confirmed_at = case
    when wb.status in ('confirmed', 'in_progress', 'completed') and wb.confirmed_at is null
      then wb.created_at
    else wb.confirmed_at
  end,
  completed_at = case
    when wb.status = 'completed' and wb.completed_at is null
      then wb.updated_at
    else wb.completed_at
  end,
  cancelled_at = case
    when wb.status = 'cancelled' and wb.cancelled_at is null
      then wb.updated_at
    else wb.cancelled_at
  end
from public.work_posts wp
where wp.id = wb.work_post_id;

create index if not exists idx_work_bookings_farmer_updated
  on public.work_bookings (farmer_id, status, updated_at desc);

create index if not exists idx_work_bookings_labour_updated
  on public.work_bookings (labour_id, status, updated_at desc);

-- 2. Immutable Booking Audit Events table
create table if not exists public.booking_events (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.work_bookings(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  actor_role public.user_role,
  event_type text not null check (char_length(trim(event_type)) between 2 and 60),
  from_status public.booking_status,
  to_status public.booking_status not null,
  reason text check (reason is null or char_length(trim(reason)) <= 500),
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_booking_events_booking_created
  on public.booking_events (booking_id, created_at desc);

alter table public.booking_events enable row level security;
alter table public.booking_events force row level security;

revoke all on public.booking_events from anon, authenticated;
grant select on public.booking_events to authenticated;

drop policy if exists "Booking participants can view booking events" on public.booking_events;
create policy "Booking participants can view booking events"
  on public.booking_events
  for select
  to authenticated
  using (
    public.current_user_is_admin()
    or exists (
      select 1 from public.work_bookings wb
      where wb.id = booking_id
        and (wb.farmer_id = auth.uid() or wb.labour_id = auth.uid())
    )
  );

-- 3. Persistent & Deduplicated Notifications table
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  booking_id uuid references public.work_bookings(id) on delete cascade,
  work_post_id uuid references public.work_posts(id) on delete cascade,
  event_type text not null check (char_length(trim(event_type)) between 2 and 80),
  title text not null check (char_length(trim(title)) between 2 and 160),
  body text not null check (char_length(trim(body)) between 2 and 500),
  dedupe_key text,
  read_at timestamptz,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_notifications_recipient_created
  on public.notifications (recipient_id, created_at desc);

create index if not exists idx_notifications_recipient_unread
  on public.notifications (recipient_id, read_at)
  where read_at is null;

create unique index if not exists uq_notifications_recipient_dedupe
  on public.notifications (recipient_id, dedupe_key)
  where dedupe_key is not null;

alter table public.notifications enable row level security;
alter table public.notifications force row level security;

revoke all on public.notifications from anon, authenticated;
grant select on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;

drop policy if exists "Users can view own notifications" on public.notifications;
create policy "Users can view own notifications"
  on public.notifications
  for select
  to authenticated
  using (auth.uid() = recipient_id or public.current_user_is_admin());

drop policy if exists "Users can mark own notifications read" on public.notifications;
create policy "Users can mark own notifications read"
  on public.notifications
  for update
  to authenticated
  using (auth.uid() = recipient_id or public.current_user_is_admin())
  with check (auth.uid() = recipient_id or public.current_user_is_admin());

-- 4. Notification deduplication & booking helper functions
create or replace function public.emit_booking_notification(
  target_recipient_id uuid,
  target_actor_id uuid,
  target_booking_id uuid,
  target_post_id uuid,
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
    booking_id,
    work_post_id,
    event_type,
    title,
    body,
    dedupe_key
  )
  values (
    target_recipient_id,
    target_actor_id,
    target_booking_id,
    target_post_id,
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

revoke all on function public.emit_booking_notification(
  uuid, uuid, uuid, uuid, text, text, text, text
) from public, anon, authenticated;

create or replace function public.build_work_terms_snapshot(
  food_provided boolean,
  accommodation_provided boolean,
  food_notes text,
  extra_notes text default null
)
returns text
language sql
immutable
set search_path = public
as $$
  select left(
    nullif(
      trim(
        concat_ws(
          '; ',
          case when coalesce(food_provided, false) then 'Food provided' else 'No food provided' end,
          case when coalesce(accommodation_provided, false) then 'Accommodation provided' else 'No accommodation provided' end,
          nullif(trim(coalesce(food_notes, '')), ''),
          nullif(trim(coalesce(extra_notes, '')), '')
        )
      ),
      ''
    ),
    1000
  );
$$;

revoke all on function public.build_work_terms_snapshot(boolean, boolean, text, text) from public, anon;

-- 5. Update Phase 4 booking & application RPCs to integrate Phase 5 lifecycle + notifications cleanly
drop function if exists public.create_booking_from_application(uuid, text);

create or replace function public.create_booking_from_application(
  target_application_id uuid,
  booking_notes text default null,
  target_work_post_id uuid default null,
  agreed_worker_count integer default 1,
  booking_terms text default null
)
returns public.work_bookings
language plpgsql
security definer
set search_path = public
as $$
declare
  caller_id uuid := auth.uid();
  caller_role public.user_role;
  app_rec public.work_applications%rowtype;
  post_rec public.work_posts%rowtype;
  created_booking public.work_bookings%rowtype;
  clean_notes text := nullif(trim(coalesce(booking_notes, '')), '');
  clean_terms text := nullif(trim(coalesce(booking_terms, '')), '');
  effective_terms text;
  effective_workers integer;
begin
  if caller_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  select role into caller_role from public.profiles where id = caller_id;

  select * into app_rec
  from public.work_applications
  where id = target_application_id
  for update;

  if not found then
    raise exception 'Application not found' using errcode = 'P0002';
  end if;

  if target_work_post_id is not null and app_rec.work_post_id <> target_work_post_id then
    raise exception 'Application does not belong to the specified work post'
      using errcode = '22023';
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
  ) then
    raise exception 'Booking already exists for this application'
      using errcode = '23505';
  end if;

  effective_workers := greatest(1, least(500, coalesce(agreed_worker_count, 1)));
  effective_terms := coalesce(
    clean_terms,
    public.build_work_terms_snapshot(
      post_rec.food_provided,
      post_rec.accommodation_provided,
      post_rec.food_accommodation_notes,
      clean_notes
    )
  );

  insert into public.work_bookings (
    work_post_id,
    application_id,
    farmer_id,
    labour_id,
    status,
    scheduled_start_date,
    agreed_wage_type,
    agreed_wage_amount,
    worker_count,
    agreed_duration_value,
    agreed_duration_unit,
    agreed_terms,
    notes,
    farmer_confirmed_at,
    status_version
  )
  values (
    post_rec.id,
    app_rec.id,
    post_rec.farmer_id,
    app_rec.labour_id,
    'pending_confirmation',
    post_rec.start_date,
    post_rec.wage_type,
    coalesce(app_rec.expected_wage_override, post_rec.wage_amount),
    effective_workers,
    post_rec.expected_duration_value,
    post_rec.expected_duration_unit,
    effective_terms,
    clean_notes,
    timezone('utc', now()),
    1
  )
  returning * into created_booking;

  insert into public.booking_events (
    booking_id,
    actor_id,
    actor_role,
    event_type,
    from_status,
    to_status,
    reason
  )
  values (
    created_booking.id,
    caller_id,
    caller_role,
    'created',
    null,
    'pending_confirmation',
    clean_notes
  );

  perform public.emit_booking_notification(
    created_booking.labour_id,
    caller_id,
    created_booking.id,
    created_booking.work_post_id,
    'booking_created',
    'New booking awaiting confirmation',
    format('Your application for "%s" was accepted. Please confirm or decline the booking.', post_rec.title),
    format('booking:%s:created:v1', created_booking.id)
  );

  return created_booking;
end;
$$;

revoke all on function public.create_booking_from_application(uuid, text, uuid, integer, text) from public, anon;
grant execute on function public.create_booking_from_application(uuid, text, uuid, integer, text) to authenticated;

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
  caller_role public.user_role;
  app_rec public.work_applications%rowtype;
  post_rec public.work_posts%rowtype;
  existing_booking public.work_bookings%rowtype;
  prev_booking_status public.booking_status;
  created_booking public.work_bookings%rowtype;
  updated_app public.work_applications%rowtype;
  new_count integer;
begin
  if caller_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  select role into caller_role from public.profiles where id = caller_id;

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

    update public.work_applications
    set
      status = next_status,
      decision_note = coalesce(nullif(trim(coalesce(decision_text, '')), ''), decision_note),
      reviewed_by = caller_id,
      reviewed_at = timezone('utc', now())
    where id = app_rec.id
    returning * into updated_app;

    -- Auto-create booking on application acceptance unless one already exists
    if not exists (
      select 1 from public.work_bookings where application_id = app_rec.id
    ) then
      insert into public.work_bookings (
        work_post_id,
        application_id,
        farmer_id,
        labour_id,
        status,
        scheduled_start_date,
        agreed_wage_type,
        agreed_wage_amount,
        worker_count,
        agreed_duration_value,
        agreed_duration_unit,
        agreed_terms,
        notes,
        farmer_confirmed_at,
        status_version
      )
      values (
        post_rec.id,
        app_rec.id,
        post_rec.farmer_id,
        app_rec.labour_id,
        'pending_confirmation',
        post_rec.start_date,
        post_rec.wage_type,
        coalesce(app_rec.expected_wage_override, post_rec.wage_amount),
        1,
        post_rec.expected_duration_value,
        post_rec.expected_duration_unit,
        public.build_work_terms_snapshot(
          post_rec.food_provided,
          post_rec.accommodation_provided,
          post_rec.food_accommodation_notes,
          decision_text
        ),
        nullif(trim(coalesce(decision_text, '')), ''),
        timezone('utc', now()),
        1
      )
      returning * into created_booking;

      insert into public.booking_events (
        booking_id, actor_id, actor_role, event_type, from_status, to_status, reason
      )
      values (
        created_booking.id,
        caller_id,
        caller_role,
        'created',
        null,
        'pending_confirmation',
        nullif(trim(coalesce(decision_text, '')), '')
      );

      perform public.emit_booking_notification(
        created_booking.labour_id,
        caller_id,
        created_booking.id,
        created_booking.work_post_id,
        'booking_created',
        'New booking awaiting confirmation',
        format('Your application for "%s" was accepted. Please confirm or decline the booking.', post_rec.title),
        format('booking:%s:created:v1', created_booking.id)
      );
    end if;

    return updated_app;

  elsif app_rec.status = 'accepted' and next_status in ('pending', 'rejected') then
    select * into existing_booking
    from public.work_bookings
    where application_id = app_rec.id
    for update;

    if found and existing_booking.status in ('in_progress', 'completed', 'disputed') then
      raise exception 'Cannot cancel acceptance after booking is %', existing_booking.status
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

    if found and existing_booking.status in ('pending_confirmation', 'confirmed') then
      prev_booking_status := existing_booking.status;
      update public.work_bookings
      set
        status = 'cancelled',
        cancelled_at = timezone('utc', now()),
        cancelled_by = caller_id,
        cancellation_reason = coalesce(
          nullif(trim(coalesce(decision_text, '')), ''),
          'Application acceptance cancelled by farmer'
        ),
        status_version = existing_booking.status_version + 1
      where id = existing_booking.id
      returning * into existing_booking;

      insert into public.booking_events (
        booking_id, actor_id, actor_role, event_type, from_status, to_status, reason
      )
      values (
        existing_booking.id,
        caller_id,
        caller_role,
        'cancelled',
        prev_booking_status,
        'cancelled',
        existing_booking.cancellation_reason
      );

      perform public.emit_booking_notification(
        existing_booking.labour_id,
        caller_id,
        existing_booking.id,
        existing_booking.work_post_id,
        'booking_cancelled',
        'Booking cancelled by farmer',
        format('The booking for "%s" was cancelled when the application acceptance was withdrawn.', post_rec.title),
        format('booking:%s:status:cancelled:v%s', existing_booking.id, existing_booking.status_version)
      );
    end if;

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
  caller_role public.user_role;
  app_rec public.work_applications%rowtype;
  post_rec public.work_posts%rowtype;
  booking_rec public.work_bookings%rowtype;
  prev_booking_status public.booking_status;
  updated_app public.work_applications%rowtype;
begin
  if caller_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  select role into caller_role from public.profiles where id = caller_id;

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

  select * into booking_rec
  from public.work_bookings wb
  where wb.application_id = app_rec.id
  for update;

  if found and booking_rec.status in ('in_progress', 'completed', 'disputed') then
    raise exception 'Cannot withdraw application with a booking in status: %', booking_rec.status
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

    if booking_rec.id is not null and booking_rec.status in ('pending_confirmation', 'confirmed') then
      prev_booking_status := booking_rec.status;
      update public.work_bookings
      set
        status = 'cancelled',
        cancelled_at = timezone('utc', now()),
        cancelled_by = caller_id,
        cancellation_reason = coalesce(booking_rec.cancellation_reason, 'Application withdrawn by worker'),
        status_version = booking_rec.status_version + 1
      where id = booking_rec.id
      returning * into booking_rec;

      insert into public.booking_events (
        booking_id, actor_id, actor_role, event_type, from_status, to_status, reason
      )
      values (
        booking_rec.id, caller_id, caller_role, 'cancelled', prev_booking_status, 'cancelled',
        booking_rec.cancellation_reason
      );

      perform public.emit_booking_notification(
        booking_rec.farmer_id,
        caller_id,
        booking_rec.id,
        booking_rec.work_post_id,
        'booking_cancelled',
        'Booking cancelled by worker withdrawal',
        format('A worker withdrew their application for "%s". The booking slot is now open.', post_rec.title),
        format('booking:%s:status:cancelled:v%s', booking_rec.id, booking_rec.status_version)
      );
    end if;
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

-- 6. Atomic Transactional Booking Lifecycle RPC (Concurrency & Lock-Ordered)
create or replace function public.transition_booking_status(
  target_booking_id uuid,
  booking_action text,
  action_reason text default null,
  expected_status public.booking_status default null
)
returns public.work_bookings
language plpgsql
security definer
set search_path = public
as $$
declare
  caller_id uuid := auth.uid();
  caller_role public.user_role;
  caller_active boolean := false;
  v_app_id uuid;
  v_post_id uuid;
  app_rec public.work_applications%rowtype;
  post_rec public.work_posts%rowtype;
  booking_rec public.work_bookings%rowtype;
  updated_booking public.work_bookings%rowtype;
  is_farmer boolean := false;
  is_labour boolean := false;
  is_admin boolean := public.current_user_is_admin();
  clean_reason text := nullif(trim(coalesce(action_reason, '')), '');
  next_status public.booking_status;
  new_version integer;
  event_label text;
  notif_title_farmer text;
  notif_body_farmer text;
  notif_title_labour text;
  notif_body_labour text;
begin
  if caller_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  select role, is_active into caller_role, caller_active
  from public.profiles where id = caller_id;

  if not found or not caller_active then
    raise exception 'Account profile is inactive or unavailable' using errcode = '42501';
  end if;

  -- Resolve parent IDs before locking in Phase 4 lock order (applications -> posts -> bookings)
  select application_id, work_post_id
  into v_app_id, v_post_id
  from public.work_bookings
  where id = target_booking_id;

  if not found then
    raise exception 'Booking not found' using errcode = 'P0002';
  end if;

  select * into app_rec from public.work_applications where id = v_app_id for update;
  select * into post_rec from public.work_posts where id = v_post_id for update;
  select * into booking_rec from public.work_bookings where id = target_booking_id for update;

  is_farmer := (booking_rec.farmer_id = caller_id);
  is_labour := (booking_rec.labour_id = caller_id);

  if not is_farmer and not is_labour and not is_admin then
    raise exception 'Unauthorized: only booking participants can update this booking'
      using errcode = '42501';
  end if;

  if expected_status is not null and booking_rec.status <> expected_status then
    raise exception 'Conflict: booking status changed concurrently to %', booking_rec.status
      using errcode = '40001';
  end if;

  if booking_action = 'confirm' then
    if booking_rec.status <> 'pending_confirmation' then
      raise exception 'Conflict: booking is already in % status', booking_rec.status
        using errcode = '40001';
    end if;

    if is_labour then
      if booking_rec.labour_confirmed_at is not null then
        raise exception 'Conflict: you have already confirmed this booking'
          using errcode = '40001';
      end if;

      next_status := case
        when booking_rec.farmer_confirmed_at is not null then 'confirmed'::public.booking_status
        else 'pending_confirmation'::public.booking_status
      end;
      new_version := booking_rec.status_version + 1;

      update public.work_bookings
      set
        labour_confirmed_at = timezone('utc', now()),
        confirmed_at = case when next_status = 'confirmed' then timezone('utc', now()) else confirmed_at end,
        confirmed_by = case when next_status = 'confirmed' then caller_id else confirmed_by end,
        status = next_status,
        status_version = new_version
      where id = booking_rec.id
      returning * into updated_booking;

      event_label := case when next_status = 'confirmed' then 'confirmed' else 'labour_confirmed' end;
      notif_title_farmer := 'Worker confirmed booking';
      notif_body_farmer := format('Worker confirmed booking for "%s" (%s).', post_rec.title, next_status);
      notif_title_labour := 'Booking status updated';
      notif_body_labour := format('Your booking for "%s" is now %s.', post_rec.title, next_status);

    elsif is_farmer or is_admin then
      if booking_rec.farmer_confirmed_at is not null and not is_admin then
        raise exception 'Conflict: awaiting worker confirmation before confirming'
          using errcode = '40001';
      end if;

      next_status := case
        when booking_rec.labour_confirmed_at is not null then 'confirmed'::public.booking_status
        else 'pending_confirmation'::public.booking_status
      end;
      new_version := booking_rec.status_version + 1;

      update public.work_bookings
      set
        farmer_confirmed_at = coalesce(farmer_confirmed_at, timezone('utc', now())),
        confirmed_at = case when next_status = 'confirmed' then timezone('utc', now()) else confirmed_at end,
        confirmed_by = case when next_status = 'confirmed' then caller_id else confirmed_by end,
        status = next_status,
        status_version = new_version
      where id = booking_rec.id
      returning * into updated_booking;

      event_label := case when next_status = 'confirmed' then 'confirmed' else 'farmer_confirmed' end;
      notif_title_farmer := 'Booking confirmation updated';
      notif_body_farmer := format('Booking for "%s" is %s.', post_rec.title, next_status);
      notif_title_labour := 'Farmer confirmed booking details';
      notif_body_labour := format('Booking for "%s" is now %s.', post_rec.title, next_status);
    end if;

  elsif booking_action = 'decline' then
    if not is_labour and not is_admin then
      raise exception 'Unauthorized: only the assigned worker can decline this booking'
        using errcode = '42501';
    end if;
    if booking_rec.status <> 'pending_confirmation' then
      raise exception 'Conflict: only pending confirmation bookings can be declined (current: %)', booking_rec.status
        using errcode = '40001';
    end if;
    if clean_reason is null or char_length(clean_reason) < 5 then
      raise exception 'Cancellation reason must be at least 5 characters'
        using errcode = '22023';
    end if;

    next_status := 'cancelled';
    new_version := booking_rec.status_version + 1;

    update public.work_bookings
    set
      status = next_status,
      cancelled_at = timezone('utc', now()),
      cancelled_by = caller_id,
      cancellation_reason = clean_reason,
      status_version = new_version
    where id = booking_rec.id
    returning * into updated_booking;

    if app_rec.status = 'accepted' then
      update public.work_applications
      set
        status = 'withdrawn',
        withdrawn_at = timezone('utc', now()),
        decision_note = left(coalesce(decision_note || ' | ', '') || 'Worker declined booking: ' || clean_reason, 500)
      where id = app_rec.id;

      update public.work_posts
      set
        accepted_workers_count = greatest(0, accepted_workers_count - 1),
        status = case
          when status = 'filled' and greatest(0, accepted_workers_count - 1) < required_workers
            then 'published'::public.work_post_status
          else status
        end
      where id = post_rec.id;
    end if;

    event_label := 'declined';
    notif_title_farmer := 'Worker declined booking';
    notif_body_farmer := format('Worker declined booking for "%s": %s', post_rec.title, clean_reason);
    notif_title_labour := 'Booking declined';
    notif_body_labour := format('You declined the booking for "%s".', post_rec.title);

  elsif booking_action = 'start' then
    if not is_farmer and not is_admin then
      raise exception 'Unauthorized: only the farmer can start booked work'
        using errcode = '42501';
    end if;
    if booking_rec.status <> 'confirmed' then
      raise exception 'Conflict: only confirmed bookings can be started (current: %)', booking_rec.status
        using errcode = '40001';
    end if;

    next_status := 'in_progress';
    new_version := booking_rec.status_version + 1;

    update public.work_bookings
    set
      status = next_status,
      started_at = timezone('utc', now()),
      started_by = caller_id,
      status_version = new_version
    where id = booking_rec.id
    returning * into updated_booking;

    event_label := 'started';
    notif_title_farmer := 'Work started';
    notif_body_farmer := format('Booking for "%s" is now in progress.', post_rec.title);
    notif_title_labour := 'Work has started';
    notif_body_labour := format('Farmer started work for "%s".', post_rec.title);

  elsif booking_action = 'complete' then
    if booking_rec.status <> 'in_progress' then
      raise exception 'Conflict: only in-progress bookings can be marked completed (current: %)', booking_rec.status
        using errcode = '40001';
    end if;

    next_status := 'completed';
    new_version := booking_rec.status_version + 1;

    update public.work_bookings
    set
      status = next_status,
      completed_at = timezone('utc', now()),
      completed_by = caller_id,
      status_version = new_version
    where id = booking_rec.id
    returning * into updated_booking;

    event_label := 'completed';
    notif_title_farmer := 'Booking completed';
    notif_body_farmer := format('Work for "%s" has been marked completed.', post_rec.title);
    notif_title_labour := 'Booking completed';
    notif_body_labour := format('Work for "%s" has been marked completed.', post_rec.title);

  elsif booking_action = 'cancel' then
    if is_labour and not is_farmer and not is_admin then
      if booking_rec.status <> 'confirmed' then
        raise exception 'Conflict: workers can cancel confirmed bookings only (use decline for pending offers; current: %)', booking_rec.status
          using errcode = '40001';
      end if;
    elsif is_farmer or is_admin then
      if booking_rec.status not in ('pending_confirmation', 'confirmed', 'in_progress') then
        raise exception 'Conflict: cannot cancel booking in status %', booking_rec.status
          using errcode = '40001';
      end if;
    end if;

    if clean_reason is null or char_length(clean_reason) < 5 then
      raise exception 'Cancellation reason must be at least 5 characters'
        using errcode = '22023';
    end if;

    next_status := 'cancelled';
    new_version := booking_rec.status_version + 1;

    update public.work_bookings
    set
      status = next_status,
      cancelled_at = timezone('utc', now()),
      cancelled_by = caller_id,
      cancellation_reason = clean_reason,
      status_version = new_version
    where id = booking_rec.id
    returning * into updated_booking;

    if app_rec.status = 'accepted' and booking_rec.status in ('pending_confirmation', 'confirmed') then
      update public.work_applications
      set
        status = case when is_labour then 'withdrawn'::public.work_application_status else 'rejected'::public.work_application_status end,
        withdrawn_at = case when is_labour then timezone('utc', now()) else withdrawn_at end,
        decision_note = clean_reason
      where id = app_rec.id;

      update public.work_posts
      set
        accepted_workers_count = greatest(0, accepted_workers_count - 1),
        status = case
          when status = 'filled' and greatest(0, accepted_workers_count - 1) < required_workers
            then 'published'::public.work_post_status
          else status
        end
      where id = post_rec.id;
    end if;

    event_label := 'cancelled';
    notif_title_farmer := 'Booking cancelled';
    notif_body_farmer := format('Booking for "%s" was cancelled: %s', post_rec.title, clean_reason);
    notif_title_labour := 'Booking cancelled';
    notif_body_labour := format('Booking for "%s" was cancelled: %s', post_rec.title, clean_reason);

  elsif booking_action = 'dispute' then
    if booking_rec.status not in ('confirmed', 'in_progress', 'completed') then
      raise exception 'Conflict: disputes can only be opened on confirmed, in-progress, or completed bookings (current: %)', booking_rec.status
        using errcode = '40001';
    end if;
    if clean_reason is null or char_length(clean_reason) < 10 then
      raise exception 'Dispute reason must be at least 10 characters'
        using errcode = '22023';
    end if;

    next_status := 'disputed';
    new_version := booking_rec.status_version + 1;

    update public.work_bookings
    set
      status = next_status,
      disputed_at = timezone('utc', now()),
      disputed_by = caller_id,
      dispute_reason = clean_reason,
      status_version = new_version
    where id = booking_rec.id
    returning * into updated_booking;

    event_label := 'disputed';
    notif_title_farmer := 'Booking dispute raised';
    notif_body_farmer := format('A dispute was flagged for "%s": %s', post_rec.title, clean_reason);
    notif_title_labour := 'Booking dispute raised';
    notif_body_labour := format('A dispute was flagged for "%s": %s', post_rec.title, clean_reason);

  elsif booking_action in ('resolve_complete', 'resolve_cancel') then
    if not is_admin then
      raise exception 'Unauthorized: only an administrator can resolve a disputed booking'
        using errcode = '42501';
    end if;
    if booking_rec.status <> 'disputed' then
      raise exception 'Conflict: booking is not in disputed status (current: %)', booking_rec.status
        using errcode = '40001';
    end if;

    next_status := case
      when booking_action = 'resolve_complete' then 'completed'::public.booking_status
      else 'cancelled'::public.booking_status
    end;
    new_version := booking_rec.status_version + 1;

    update public.work_bookings
    set
      status = next_status,
      completed_at = case when next_status = 'completed' then coalesce(completed_at, timezone('utc', now())) else completed_at end,
      completed_by = case when next_status = 'completed' then caller_id else completed_by end,
      cancelled_at = case when next_status = 'cancelled' then coalesce(cancelled_at, timezone('utc', now())) else cancelled_at end,
      cancelled_by = case when next_status = 'cancelled' then caller_id else cancelled_by end,
      cancellation_reason = case when next_status = 'cancelled' then coalesce(clean_reason, dispute_reason, 'Resolved as cancelled') else cancellation_reason end,
      status_version = new_version
    where id = booking_rec.id
    returning * into updated_booking;

    event_label := 'resolved';
    notif_title_farmer := 'Booking dispute resolved';
    notif_body_farmer := format('Dispute for "%s" resolved as %s.', post_rec.title, next_status);
    notif_title_labour := 'Booking dispute resolved';
    notif_body_labour := format('Dispute for "%s" resolved as %s.', post_rec.title, next_status);

  else
    raise exception 'Unsupported booking action: %', booking_action
      using errcode = '22023';
  end if;

  insert into public.booking_events (
    booking_id,
    actor_id,
    actor_role,
    event_type,
    from_status,
    to_status,
    reason
  )
  values (
    updated_booking.id,
    caller_id,
    caller_role,
    event_label,
    booking_rec.status,
    updated_booking.status,
    clean_reason
  );

  -- Emit deduped notifications to both parties cleanly
  perform public.emit_booking_notification(
    updated_booking.farmer_id,
    caller_id,
    updated_booking.id,
    updated_booking.work_post_id,
    'booking_' || event_label,
    notif_title_farmer,
    notif_body_farmer,
    format('booking:%s:event:%s:v%s', updated_booking.id, event_label, new_version)
  );

  perform public.emit_booking_notification(
    updated_booking.labour_id,
    caller_id,
    updated_booking.id,
    updated_booking.work_post_id,
    'booking_' || event_label,
    notif_title_labour,
    notif_body_labour,
    format('booking:%s:event:%s:v%s', updated_booking.id, event_label, new_version)
  );

  return updated_booking;
end;
$$;

revoke all on function public.transition_booking_status(
  uuid, text, text, public.booking_status
) from public, anon;
grant execute on function public.transition_booking_status(
  uuid, text, text, public.booking_status
) to authenticated;

-- 7. Privacy-preserving Participant Booking Queries
create or replace function public.get_my_bookings(
  filter_bucket text default null
)
returns table (
  id uuid,
  work_post_id uuid,
  application_id uuid,
  farmer_id uuid,
  labour_id uuid,
  status public.booking_status,
  scheduled_start_date date,
  agreed_wage_type public.work_wage_type,
  agreed_wage_amount numeric,
  worker_count integer,
  agreed_duration_value integer,
  agreed_duration_unit text,
  agreed_terms text,
  notes text,
  farmer_confirmed_at timestamptz,
  labour_confirmed_at timestamptz,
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
  post_title text,
  post_category text,
  post_state text,
  post_district text,
  post_taluk text,
  post_village text,
  post_location_label text,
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
  caller_role public.user_role;
  caller_active boolean := false;
begin
  if caller_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  select p.role, p.is_active into caller_role, caller_active
  from public.profiles p where p.id = caller_id;

  if not found or not caller_active or caller_role not in ('farmer', 'labour', 'admin') then
    raise exception 'Unauthorized: only farmer, labour, or admin accounts can view bookings'
      using errcode = '42501';
  end if;

  return query
  select
    wb.id,
    wb.work_post_id,
    wb.application_id,
    wb.farmer_id,
    wb.labour_id,
    wb.status,
    wb.scheduled_start_date,
    wb.agreed_wage_type,
    wb.agreed_wage_amount,
    wb.worker_count,
    coalesce(wb.agreed_duration_value, wp.expected_duration_value) as agreed_duration_value,
    coalesce(wb.agreed_duration_unit, wp.expected_duration_unit) as agreed_duration_unit,
    wb.agreed_terms,
    wb.notes,
    wb.farmer_confirmed_at,
    wb.labour_confirmed_at,
    wb.confirmed_at,
    wb.started_at,
    wb.completed_at,
    wb.cancelled_at,
    case when wb.status = 'cancelled' then wb.cancellation_reason else null end as cancellation_reason,
    wb.disputed_at,
    case when wb.status = 'disputed' then wb.dispute_reason else null end as dispute_reason,
    wb.status_version,
    wb.created_at,
    wb.updated_at,
    wp.title as post_title,
    wp.work_category as post_category,
    wp.state as post_state,
    wp.district as post_district,
    wp.taluk as post_taluk,
    wp.village as post_village,
    wp.location_label as post_location_label,
    cp.id as counterpart_id,
    cp.full_name as counterpart_name,
    cp.role as counterpart_role,
    cp.role_verified as counterpart_verified,
    cp.district as counterpart_district,
    cp.taluk as counterpart_taluk,
    cp.village as counterpart_village,
    case
      when wb.status in ('confirmed', 'in_progress', 'disputed') then cp.phone
      else null
    end as counterpart_phone
  from public.work_bookings wb
  join public.work_posts wp on wp.id = wb.work_post_id
  join public.profiles cp on cp.id = case
    when wb.farmer_id = caller_id then wb.labour_id
    else wb.farmer_id
  end
  where (
    wb.farmer_id = caller_id
    or wb.labour_id = caller_id
    or public.current_user_is_admin()
  )
    and (
      filter_bucket is null
      or filter_bucket = 'all'
      or (filter_bucket = 'upcoming' and wb.status in ('pending_confirmation', 'confirmed'))
      or (filter_bucket = 'active' and wb.status in ('in_progress', 'disputed'))
      or (filter_bucket = 'completed' and wb.status = 'completed')
      or (filter_bucket = 'cancelled' and wb.status = 'cancelled')
      or (filter_bucket in ('pending_confirmation', 'confirmed', 'in_progress', 'completed', 'cancelled', 'disputed') and wb.status::text = filter_bucket)
    )
  order by wb.scheduled_start_date asc, wb.updated_at desc;
end;
$$;

revoke all on function public.get_my_bookings(text) from public, anon;
grant execute on function public.get_my_bookings(text) to authenticated;

create or replace function public.get_booking_detail(
  target_booking_id uuid
)
returns table (
  id uuid,
  work_post_id uuid,
  application_id uuid,
  farmer_id uuid,
  labour_id uuid,
  status public.booking_status,
  scheduled_start_date date,
  agreed_wage_type public.work_wage_type,
  agreed_wage_amount numeric,
  worker_count integer,
  agreed_duration_value integer,
  agreed_duration_unit text,
  agreed_terms text,
  notes text,
  farmer_confirmed_at timestamptz,
  labour_confirmed_at timestamptz,
  confirmed_at timestamptz,
  started_at timestamptz,
  completed_at timestamptz,
  cancelled_at timestamptz,
  cancellation_reason text,
  cancelled_by uuid,
  disputed_at timestamptz,
  dispute_reason text,
  disputed_by uuid,
  status_version integer,
  created_at timestamptz,
  updated_at timestamptz,
  post_title text,
  post_description text,
  post_category text,
  post_state text,
  post_district text,
  post_taluk text,
  post_village text,
  post_location_label text,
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
  counterpart_phone text,
  counterpart_skills text[],
  counterpart_experience_years integer
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  caller_id uuid := auth.uid();
  is_admin boolean := public.current_user_is_admin();
  wb public.work_bookings%rowtype;
  wp public.work_posts%rowtype;
  can_see_exact boolean := false;
begin
  if caller_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  select * into wb from public.work_bookings b where b.id = target_booking_id;
  if not found then
    return;
  end if;

  if wb.farmer_id <> caller_id and wb.labour_id <> caller_id and not is_admin then
    raise exception 'Unauthorized: booking access restricted to participants'
      using errcode = '42501';
  end if;

  select * into wp from public.work_posts p where p.id = wb.work_post_id;

  can_see_exact := (
    wb.farmer_id = caller_id
    or is_admin
    or (
      wp.share_exact_location = true
      and wb.status in ('confirmed', 'in_progress', 'disputed')
    )
  );

  return query
  select
    wb.id,
    wb.work_post_id,
    wb.application_id,
    wb.farmer_id,
    wb.labour_id,
    wb.status,
    wb.scheduled_start_date,
    wb.agreed_wage_type,
    wb.agreed_wage_amount,
    wb.worker_count,
    coalesce(wb.agreed_duration_value, wp.expected_duration_value) as agreed_duration_value,
    coalesce(wb.agreed_duration_unit, wp.expected_duration_unit) as agreed_duration_unit,
    wb.agreed_terms,
    wb.notes,
    wb.farmer_confirmed_at,
    wb.labour_confirmed_at,
    wb.confirmed_at,
    wb.started_at,
    wb.completed_at,
    wb.cancelled_at,
    case when wb.status = 'cancelled' then wb.cancellation_reason else null end as cancellation_reason,
    case when wb.status = 'cancelled' then wb.cancelled_by else null end as cancelled_by,
    wb.disputed_at,
    case when wb.status = 'disputed' then wb.dispute_reason else null end as dispute_reason,
    case when wb.status = 'disputed' then wb.disputed_by else null end as disputed_by,
    wb.status_version,
    wb.created_at,
    wb.updated_at,
    wp.title as post_title,
    wp.description as post_description,
    wp.work_category as post_category,
    wp.state as post_state,
    wp.district as post_district,
    wp.taluk as post_taluk,
    wp.village as post_village,
    wp.location_label as post_location_label,
    greatest(-89.9, least(89.9,
      round((wp.latitude / 0.015)::numeric, 0)::double precision * 0.015
      + (((hashtext(wp.id::text) % 7) - 3)::double precision * 0.001)
    )) as approx_latitude,
    greatest(-179.9, least(179.9,
      round((wp.longitude / 0.015)::numeric, 0)::double precision * 0.015
      + ((((hashtext(wp.id::text || ':lng')) % 7) - 3)::double precision * 0.001)
    )) as approx_longitude,
    case when can_see_exact then wp.latitude else null end as exact_latitude,
    case when can_see_exact then wp.longitude else null end as exact_longitude,
    can_see_exact as location_is_exact,
    cp.id as counterpart_id,
    cp.full_name as counterpart_name,
    cp.role as counterpart_role,
    cp.role_verified as counterpart_verified,
    cp.district as counterpart_district,
    cp.taluk as counterpart_taluk,
    cp.village as counterpart_village,
    case
      when wb.status in ('confirmed', 'in_progress', 'disputed') then cp.phone
      else null
    end as counterpart_phone,
    coalesce(lp.skills, '{}') as counterpart_skills,
    lp.experience_years as counterpart_experience_years
  from public.profiles cp
  left join public.labour_profiles lp on lp.user_id = cp.id and cp.role = 'labour'
  where cp.id = case
    when wb.farmer_id = caller_id then wb.labour_id
    else wb.farmer_id
  end;
end;
$$;

revoke all on function public.get_booking_detail(uuid) from public, anon;
grant execute on function public.get_booking_detail(uuid) to authenticated;

-- 8. Notification Reader & Mark-Read RPC
create or replace function public.mark_notification_read(
  target_notification_id uuid default null
)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  caller_id uuid := auth.uid();
  updated_count integer := 0;
begin
  if caller_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  if target_notification_id is not null then
    update public.notifications
    set read_at = coalesce(read_at, timezone('utc', now()))
    where id = target_notification_id
      and recipient_id = caller_id;
  else
    update public.notifications
    set read_at = timezone('utc', now())
    where recipient_id = caller_id
      and read_at is null;
  end if;

  get diagnostics updated_count = row_count;
  return updated_count;
end;
$$;

revoke all on function public.mark_notification_read(uuid) from public, anon;
grant execute on function public.mark_notification_read(uuid) to authenticated;

-- 9. Register tables with Supabase Realtime when available
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    begin
      alter publication supabase_realtime add table public.work_bookings;
    exception when duplicate_object then
      null;
    end;
    begin
      alter publication supabase_realtime add table public.notifications;
    exception when duplicate_object then
      null;
    end;
  end if;
end
$$;

commit;
