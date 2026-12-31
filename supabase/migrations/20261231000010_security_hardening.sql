-- Migration 0010: Forward Security Hardening (Advisor ACLs, Oracle Closure, Location Scoping & Active-Account Enforcement)
-- Safe forward-only migration; does not modify applied migrations 0001-0009.

begin;

-- =============================================================================
-- 1. Trigger-Only & Internal Helper ACL Hardening
--    PostgreSQL verifies EXECUTE on trigger functions at CREATE TRIGGER time, not
--    during table DML. Revoking PUBLIC/anon/authenticated eliminates client RPC exposure
--    without affecting auth.users triggers or audit/chat triggers.
-- =============================================================================
revoke all on function public.handle_new_user()
  from public, anon, authenticated;

revoke all on function public.sync_user_contact_from_auth()
  from public, anon, authenticated;

revoke all on function public.protect_chat_report_evidence()
  from public, anon, authenticated;

revoke all on function public.prevent_admin_audit_mutation()
  from public, anon, authenticated;

-- Re-affirm exact signature-qualified revocations for all 5 internal SECURITY DEFINER helpers
-- (Only called from SECURITY DEFINER RPCs owned by postgres; never needed by RLS, triggers, or SECURITY INVOKER functions.)
revoke all on function public.emit_booking_notification(
  uuid, uuid, uuid, uuid, text, text, text, text
) from public, anon, authenticated;

revoke all on function public.emit_chat_notification(
  uuid, uuid, uuid, uuid, uuid, text, text, text
) from public, anon, authenticated;

revoke all on function public.emit_vehicle_booking_notification(
  uuid, uuid, uuid, uuid, text, text, text, text
) from public, anon, authenticated;

revoke all on function public.emit_admin_user_notification(
  uuid, uuid, text, text, text, text
) from public, anon, authenticated;

revoke all on function public.append_admin_audit_log(
  uuid, text, text, uuid, uuid, text, text, jsonb
) from public, anon, authenticated;

-- =============================================================================
-- 2. Close is_conversation_participant(uuid, uuid) Membership Oracle & Inline RLS
--    Inline non-recursive conversation checks directly into chat RLS policies so
--    authenticated clients never need EXECUTE on is_conversation_participant().
--    The 6 SECURITY DEFINER chat RPCs in 0008 retain owner execution safely.
-- =============================================================================
drop policy if exists "Participants can view conversation messages" on public.chat_messages;
create policy "Participants can view conversation messages"
  on public.chat_messages
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.conversations c
      where c.id = chat_messages.conversation_id
        and (
          c.farmer_id = auth.uid()
          or c.labour_id = auth.uid()
          or c.vehicle_owner_id = auth.uid()
        )
    )
    or public.current_user_is_admin()
  );

drop policy if exists "Participants can view attachment metadata" on public.chat_attachments;
create policy "Participants can view attachment metadata"
  on public.chat_attachments
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.conversations c
      where c.id = chat_attachments.conversation_id
        and (
          c.farmer_id = auth.uid()
          or c.labour_id = auth.uid()
          or c.vehicle_owner_id = auth.uid()
        )
    )
    or public.current_user_is_admin()
  );

drop policy if exists "Participants can view conversation read receipts" on public.chat_message_reads;
create policy "Participants can view conversation read receipts"
  on public.chat_message_reads
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.conversations c
      where c.id = chat_message_reads.conversation_id
        and (
          c.farmer_id = auth.uid()
          or c.labour_id = auth.uid()
          or c.vehicle_owner_id = auth.uid()
        )
    )
    or public.current_user_is_admin()
  );

drop policy if exists "Users can insert only their own read receipts" on public.chat_message_reads;
create policy "Users can insert only their own read receipts"
  on public.chat_message_reads
  for insert
  to authenticated
  with check (
    auth.uid() = user_id
    and exists (
      select 1
      from public.conversations c
      where c.id = chat_message_reads.conversation_id
        and (
          c.farmer_id = auth.uid()
          or c.labour_id = auth.uid()
          or c.vehicle_owner_id = auth.uid()
        )
    )
  );

drop policy if exists "Users can update only their own read receipts" on public.chat_message_reads;
create policy "Users can update only their own read receipts"
  on public.chat_message_reads
  for update
  to authenticated
  using (
    auth.uid() = user_id
    and exists (
      select 1
      from public.conversations c
      where c.id = chat_message_reads.conversation_id
        and (
          c.farmer_id = auth.uid()
          or c.labour_id = auth.uid()
          or c.vehicle_owner_id = auth.uid()
        )
    )
  )
  with check (
    auth.uid() = user_id
    and exists (
      select 1
      from public.conversations c
      where c.id = chat_message_reads.conversation_id
        and (
          c.farmer_id = auth.uid()
          or c.labour_id = auth.uid()
          or c.vehicle_owner_id = auth.uid()
        )
    )
  );

create or replace function public.is_conversation_participant(
  target_conversation_id uuid,
  target_user_id uuid default auth.uid()
)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  caller_id uuid := auth.uid();
begin
  if caller_id is null then
    return false;
  end if;

  if target_user_id is distinct from caller_id and not public.current_user_is_admin() then
    raise exception 'Forbidden: cannot inspect another user conversation membership'
      using errcode = '42501';
  end if;

  return exists (
    select 1
    from public.conversations c
    where c.id = target_conversation_id
      and (
        c.farmer_id = target_user_id
        or c.labour_id = target_user_id
        or c.vehicle_owner_id = target_user_id
      )
  );
end;
$$;

revoke all on function public.is_conversation_participant(uuid, uuid)
  from public, anon, authenticated;

-- =============================================================================
-- 3. Harden get_safe_profile_location(uuid) Against Unrelated User Enumeration
--    Allows: own profile location, active admins, and active application/booking counterparts.
--    Returns zero rows for unrelated authenticated users; enforces active caller state.
-- =============================================================================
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
declare
  caller_id uuid := auth.uid();
  caller_active boolean := false;
  is_admin boolean := false;
begin
  if caller_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  select p_caller.is_active
  into caller_active
  from public.profiles p_caller
  where p_caller.id = caller_id;

  if not found or not caller_active then
    raise exception 'Account profile is inactive or unavailable'
      using errcode = '42501';
  end if;

  is_admin := public.current_user_is_admin();

  return query
  select
    p.id as user_id,
    p.state,
    p.district,
    p.taluk,
    p.service_radius_km,
    case
      when p.id = caller_id or is_admin or p.share_exact_location = true
        then p.latitude
      else null
    end as latitude,
    case
      when p.id = caller_id or is_admin or p.share_exact_location = true
        then p.longitude
      else null
    end as longitude,
    (p.id = caller_id or is_admin or p.share_exact_location = true) as is_exact
  from public.profiles p
  where p.id = target_user_id
    and p.is_active = true
    and (
      p.id = caller_id
      or is_admin
      or exists (
        select 1
        from public.work_applications wa
        join public.work_posts wp on wp.id = wa.work_post_id
        where wa.status in ('pending', 'accepted')
          and (
            (wa.labour_id = caller_id and wp.farmer_id = p.id)
            or (wp.farmer_id = caller_id and wa.labour_id = p.id)
          )
      )
      or exists (
        select 1
        from public.work_bookings wb
        where wb.status in ('pending_confirmation', 'confirmed', 'in_progress', 'disputed')
          and (
            (wb.farmer_id = caller_id and wb.labour_id = p.id)
            or (wb.labour_id = caller_id and wb.farmer_id = p.id)
          )
      )
      or exists (
        select 1
        from public.vehicle_bookings vb
        where vb.status in ('pending', 'accepted', 'confirmed', 'in_progress', 'disputed')
          and (
            (vb.farmer_id = caller_id and vb.owner_id = p.id)
            or (vb.owner_id = caller_id and vb.farmer_id = p.id)
          )
      )
    );
end;
$$;

revoke all on function public.get_safe_profile_location(uuid) from public, anon;
grant execute on function public.get_safe_profile_location(uuid) to authenticated;

-- =============================================================================
-- 4. Suspended-Account Protection (Authoritative DB is_active Checks)
--    Blocks suspended users with still-valid JWTs from mutating Phase 5 workflows.
-- =============================================================================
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
  caller_active boolean := false;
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

  select role, is_active
  into caller_role, caller_active
  from public.profiles
  where id = caller_id;

  if not found or not caller_active then
    raise exception 'Account profile is inactive or unavailable'
      using errcode = '42501';
  end if;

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

revoke all on function public.create_booking_from_application(
  uuid, text, uuid, integer, text
) from public, anon;
grant execute on function public.create_booking_from_application(
  uuid, text, uuid, integer, text
) to authenticated;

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
  caller_active boolean := false;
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

  select role, is_active
  into caller_role, caller_active
  from public.profiles
  where id = caller_id;

  if not found or not caller_active then
    raise exception 'Account profile is inactive or unavailable'
      using errcode = '42501';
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

revoke all on function public.decide_work_application(
  uuid, public.work_application_status, text
) from public, anon;
grant execute on function public.decide_work_application(
  uuid, public.work_application_status, text
) to authenticated;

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
  caller_active boolean := false;
  app_rec public.work_applications%rowtype;
  post_rec public.work_posts%rowtype;
  booking_rec public.work_bookings%rowtype;
  prev_booking_status public.booking_status;
  updated_app public.work_applications%rowtype;
begin
  if caller_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  select role, is_active
  into caller_role, caller_active
  from public.profiles
  where id = caller_id;

  if not found or not caller_active then
    raise exception 'Account profile is inactive or unavailable'
      using errcode = '42501';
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

-- =============================================================================
-- 5. Confirm Admin RPC & Helper ACL Posture (All 16 Admin RPCs + current_user_is_admin)
--    Each admin RPC requires authenticated execution for SSR PostgREST JWT calls
--    and enforces current_user_is_admin() (role = 'admin' AND is_active = true).
-- =============================================================================
revoke all on function public.current_user_is_admin() from public, anon;
grant execute on function public.current_user_is_admin() to authenticated;

revoke all on function public.get_admin_dashboard_summary() from public, anon;
grant execute on function public.get_admin_dashboard_summary() to authenticated;

revoke all on function public.admin_list_users(text, text, text, integer, integer) from public, anon;
grant execute on function public.admin_list_users(text, text, text, integer, integer) to authenticated;

revoke all on function public.admin_set_user_suspension(uuid, boolean, text) from public, anon;
grant execute on function public.admin_set_user_suspension(uuid, boolean, text) to authenticated;

revoke all on function public.admin_list_verification_requests(text, integer, integer) from public, anon;
grant execute on function public.admin_list_verification_requests(text, integer, integer) to authenticated;

revoke all on function public.admin_review_verification(
  uuid, public.verification_request_status, text, text
) from public, anon;
grant execute on function public.admin_review_verification(
  uuid, public.verification_request_status, text, text
) to authenticated;

revoke all on function public.admin_list_vehicle_documents(text, integer, integer) from public, anon;
grant execute on function public.admin_list_vehicle_documents(text, integer, integer) to authenticated;

revoke all on function public.admin_log_vehicle_document_access(uuid) from public, anon;
grant execute on function public.admin_log_vehicle_document_access(uuid) to authenticated;

revoke all on function public.admin_review_vehicle_document(
  uuid, public.vehicle_doc_review_status, text
) from public, anon;
grant execute on function public.admin_review_vehicle_document(
  uuid, public.vehicle_doc_review_status, text
) to authenticated;

revoke all on function public.admin_list_chat_reports(text, integer, integer) from public, anon;
grant execute on function public.admin_list_chat_reports(text, integer, integer) to authenticated;

revoke all on function public.admin_moderate_chat_report(
  uuid, public.chat_report_status, text, text
) from public, anon;
grant execute on function public.admin_moderate_chat_report(
  uuid, public.chat_report_status, text, text
) to authenticated;

revoke all on function public.admin_list_booking_disputes(text, integer, integer) from public, anon;
grant execute on function public.admin_list_booking_disputes(text, integer, integer) to authenticated;

revoke all on function public.admin_resolve_booking_dispute(text, uuid, text, text) from public, anon;
grant execute on function public.admin_resolve_booking_dispute(text, uuid, text, text) to authenticated;

revoke all on function public.admin_scan_fraud_alerts() from public, anon;
grant execute on function public.admin_scan_fraud_alerts() to authenticated;

revoke all on function public.admin_list_fraud_alerts(text, integer, integer) from public, anon;
grant execute on function public.admin_list_fraud_alerts(text, integer, integer) to authenticated;

revoke all on function public.admin_review_fraud_alert(
  uuid, public.fraud_alert_status, text
) from public, anon;
grant execute on function public.admin_review_fraud_alert(
  uuid, public.fraud_alert_status, text
) to authenticated;

revoke all on function public.admin_list_audit_logs(text, integer, integer) from public, anon;
grant execute on function public.admin_list_audit_logs(text, integer, integer) to authenticated;

commit;
