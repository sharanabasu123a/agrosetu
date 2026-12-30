-- Phase 8: Admin Dashboard, Verification, Moderation & Rule-Based Fraud Protection
-- Stack: PostgreSQL + Supabase Auth + RLS + Storage + Realtime
-- Builds strictly on Phases 1-7 tables and dispute RPCs without duplicate systems.

begin;

-- =============================================================================
-- 1. Phase 8 Enums (dedicated enums avoid altering existing ones mid-tx)
-- =============================================================================
do $$
begin
  if not exists (
    select 1 from pg_type t
    join pg_namespace n on n.oid = t.typnamespace
    where n.nspname = 'public' and t.typname = 'verification_request_status'
  ) then
    create type public.verification_request_status as enum (
      'pending',
      'needs_info',
      'approved',
      'rejected'
    );
  end if;

  if not exists (
    select 1 from pg_type t
    join pg_namespace n on n.oid = t.typnamespace
    where n.nspname = 'public' and t.typname = 'vehicle_doc_review_status'
  ) then
    create type public.vehicle_doc_review_status as enum (
      'pending',
      'needs_info',
      'approved',
      'rejected'
    );
  end if;

  if not exists (
    select 1 from pg_type t
    join pg_namespace n on n.oid = t.typnamespace
    where n.nspname = 'public' and t.typname = 'fraud_signal_severity'
  ) then
    create type public.fraud_signal_severity as enum (
      'low',
      'medium',
      'high'
    );
  end if;

  if not exists (
    select 1 from pg_type t
    join pg_namespace n on n.oid = t.typnamespace
    where n.nspname = 'public' and t.typname = 'fraud_alert_status'
  ) then
    create type public.fraud_alert_status as enum (
      'open',
      'reviewed',
      'dismissed_false_positive',
      'resolved'
    );
  end if;
end $$;

-- =============================================================================
-- 2. Extend existing profiles, chat_reports, and vehicle_private_documents safely
-- =============================================================================
alter table public.profiles
  add column if not exists suspended_reason text,
  add column if not exists suspended_at timestamptz,
  add column if not exists suspended_by uuid references public.profiles(id) on delete set null;

alter table public.chat_reports
  add column if not exists moderation_notes text,
  add column if not exists moderation_action text;

alter table public.vehicle_private_documents
  add column if not exists review_status public.vehicle_doc_review_status not null default 'pending',
  add column if not exists review_notes text,
  add column if not exists reviewed_by uuid references public.profiles(id) on delete set null,
  add column if not exists reviewed_at timestamptz;

create index if not exists idx_vehicle_private_documents_review_status
  on public.vehicle_private_documents (review_status, created_at desc);

create index if not exists idx_profiles_role_active_created
  on public.profiles (role, is_active, created_at desc);

-- Strengthen profile privilege protection so ordinary users cannot alter suspension metadata
-- SECURITY INVOKER preserves caller role identity ('authenticated' vs 'service_role'/'postgres').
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
    raise exception 'Unauthorized role modification'
      using errcode = '42501';
  end if;
  if new.role_verified is distinct from old.role_verified then
    raise exception 'Unauthorized verification modification'
      using errcode = '42501';
  end if;
  if new.is_active is distinct from old.is_active then
    raise exception 'Unauthorized account status modification'
      using errcode = '42501';
  end if;
  if new.suspended_reason is distinct from old.suspended_reason
     or new.suspended_at is distinct from old.suspended_at
     or new.suspended_by is distinct from old.suspended_by then
    raise exception 'Unauthorized account suspension modification'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

-- Preserve original chat report evidence snapshot immutably
create or replace function public.protect_chat_report_evidence()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.evidence_snapshot is distinct from old.evidence_snapshot then
    raise exception 'Evidence snapshot is immutable and cannot be altered'
      using errcode = '42501';
  end if;
  if new.reporter_id is distinct from old.reporter_id
     or new.reported_user_id is distinct from old.reported_user_id
     or new.conversation_id is distinct from old.conversation_id
     or new.message_id is distinct from old.message_id then
    raise exception 'Report actor references cannot be modified'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_protect_chat_report_evidence on public.chat_reports;
create trigger trg_protect_chat_report_evidence
  before update on public.chat_reports
  for each row
  execute function public.protect_chat_report_evidence();

-- Prevent ordinary users from inserting or changing vehicle document review fields
create or replace function public.protect_vehicle_doc_review_fields()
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
    new.review_status := 'pending'::public.vehicle_doc_review_status;
    new.review_notes := null;
    new.reviewed_by := null;
    new.reviewed_at := null;
    return new;
  end if;

  raise exception 'Unauthorized vehicle document moderation modification'
    using errcode = '42501';
end;
$$;

drop trigger if exists trg_protect_vehicle_doc_review_fields on public.vehicle_private_documents;
create trigger trg_protect_vehicle_doc_review_fields
  before insert or update on public.vehicle_private_documents
  for each row
  execute function public.protect_vehicle_doc_review_fields();

-- =============================================================================
-- 3. Privacy & Notification Helpers
-- =============================================================================
create or replace function public.mask_phone_number(raw_phone text)
returns text
language sql
immutable
set search_path = public
as $$
  select case
    when raw_phone is null or char_length(trim(raw_phone)) < 4 then null
    when char_length(trim(raw_phone)) <= 6 then '••••' || right(trim(raw_phone), 2)
    else left(trim(raw_phone), 3) || '•••••' || right(trim(raw_phone), 4)
  end;
$$;

revoke all on function public.mask_phone_number(text) from public, anon;

create or replace function public.emit_admin_user_notification(
  target_recipient_id uuid,
  target_actor_id uuid,
  notif_event_type text,
  notif_title text,
  notif_body text,
  dedupe_identifier text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.notifications (
    recipient_id,
    actor_id,
    event_type,
    title,
    body,
    dedupe_key
  )
  values (
    target_recipient_id,
    target_actor_id,
    notif_event_type,
    notif_title,
    notif_body,
    nullif(trim(coalesce(dedupe_identifier, '')), '')
  )
  on conflict (recipient_id, dedupe_key)
  where dedupe_key is not null
  do nothing;
end;
$$;

revoke all on function public.emit_admin_user_notification(
  uuid, uuid, text, text, text, text
) from public, anon, authenticated;

-- =============================================================================
-- 4. Append-Only Admin Audit Logs
-- =============================================================================
create table if not exists public.admin_audit_logs (
  id uuid primary key default gen_random_uuid(),
  admin_id uuid not null references public.profiles(id) on delete restrict,
  action_type text not null check (
    action_type in (
      'user_verified',
      'user_verification_rejected',
      'user_verification_needs_info',
      'user_suspended',
      'user_restored',
      'vehicle_doc_viewed',
      'vehicle_doc_approved',
      'vehicle_doc_rejected',
      'vehicle_doc_needs_info',
      'chat_report_reviewed',
      'chat_report_resolved',
      'chat_report_dismissed',
      'work_dispute_resolved',
      'vehicle_dispute_resolved',
      'fraud_scan_run',
      'fraud_alert_reviewed',
      'fraud_alert_dismissed',
      'fraud_alert_resolved'
    )
  ),
  entity_type text not null check (
    entity_type in (
      'profile',
      'verification_request',
      'vehicle',
      'vehicle_document',
      'chat_report',
      'work_booking',
      'vehicle_booking',
      'fraud_alert',
      'system'
    )
  ),
  entity_id uuid,
  target_user_id uuid references public.profiles(id) on delete set null,
  decision text,
  reason text check (reason is null or char_length(reason) <= 1000),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_admin_audit_logs_created
  on public.admin_audit_logs (created_at desc);

create index if not exists idx_admin_audit_logs_admin_created
  on public.admin_audit_logs (admin_id, created_at desc);

create index if not exists idx_admin_audit_logs_entity
  on public.admin_audit_logs (entity_type, entity_id);

-- Immutable trigger blocks UPDATE and DELETE unconditionally for non-superuser sessions
create or replace function public.prevent_admin_audit_mutation()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  raise exception 'Audit logs are append-only and cannot be modified or deleted'
    using errcode = '42501';
end;
$$;

drop trigger if exists trg_prevent_admin_audit_mutation on public.admin_audit_logs;
create trigger trg_prevent_admin_audit_mutation
  before update or delete on public.admin_audit_logs
  for each row
  execute function public.prevent_admin_audit_mutation();

alter table public.admin_audit_logs enable row level security;
alter table public.admin_audit_logs force row level security;

revoke all on public.admin_audit_logs from anon, authenticated;
grant select on public.admin_audit_logs to authenticated;

drop policy if exists "Only admins can view audit logs" on public.admin_audit_logs;
create policy "Only admins can view audit logs"
  on public.admin_audit_logs
  for select
  to authenticated
  using (public.current_user_is_admin());

create or replace function public.append_admin_audit_log(
  actor_admin_id uuid,
  act_type text,
  ent_type text,
  ent_id uuid default null,
  tgt_user_id uuid default null,
  dec_value text default null,
  reason_value text default null,
  meta_value jsonb default '{}'::jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  new_id uuid;
begin
  insert into public.admin_audit_logs (
    admin_id,
    action_type,
    entity_type,
    entity_id,
    target_user_id,
    decision,
    reason,
    metadata
  )
  values (
    actor_admin_id,
    act_type,
    ent_type,
    ent_id,
    tgt_user_id,
    nullif(trim(coalesce(dec_value, '')), ''),
    nullif(trim(coalesce(reason_value, '')), ''),
    coalesce(meta_value, '{}'::jsonb)
  )
  returning id into new_id;

  return new_id;
end;
$$;

revoke all on function public.append_admin_audit_log(
  uuid, text, text, uuid, uuid, text, text, jsonb
) from public, anon, authenticated;

-- =============================================================================
-- 5. User Verification Requests + Private Storage Bucket
-- =============================================================================
create table if not exists public.verification_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  requested_role public.user_role not null check (
    requested_role in ('farmer', 'labour', 'vehicle_owner')
  ),
  status public.verification_request_status not null default 'pending',
  submission_notes text check (submission_notes is null or char_length(submission_notes) <= 1000),
  document_paths text[] not null default '{}',
  admin_notes text check (admin_notes is null or char_length(admin_notes) <= 1000),
  decision_reason text check (decision_reason is null or char_length(decision_reason) <= 1000),
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create unique index if not exists uq_verification_requests_open_user
  on public.verification_requests (user_id)
  where status in ('pending', 'needs_info');

create index if not exists idx_verification_requests_status_created
  on public.verification_requests (status, created_at desc);

create index if not exists idx_verification_requests_user_created
  on public.verification_requests (user_id, created_at desc);

drop trigger if exists trg_verification_requests_updated_at on public.verification_requests;
create trigger trg_verification_requests_updated_at
  before update on public.verification_requests
  for each row
  execute function public.set_updated_at();

alter table public.verification_requests enable row level security;
alter table public.verification_requests force row level security;

revoke all on public.verification_requests from anon, authenticated;
grant select on public.verification_requests to authenticated;

drop policy if exists "Users can view their own verification requests" on public.verification_requests;
create policy "Users can view their own verification requests"
  on public.verification_requests
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Admins can view all verification requests" on public.verification_requests;
create policy "Admins can view all verification requests"
  on public.verification_requests
  for select
  to authenticated
  using (public.current_user_is_admin());

-- Private verification documents bucket (owner/admin only, never public)
do $$
begin
  if exists (
    select 1 from information_schema.tables
    where table_schema = 'storage' and table_name = 'buckets'
  ) then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values (
      'verification-documents',
      'verification-documents',
      false,
      5242880,
      array['application/pdf', 'image/jpeg', 'image/png', 'image/webp']
    )
    on conflict (id) do update
    set
      public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;
  end if;
end
$$;

do $$
begin
  if exists (
    select 1 from information_schema.tables
    where table_schema = 'storage' and table_name = 'objects'
  ) then
    execute 'drop policy if exists "Owners can upload own verification documents" on storage.objects';
    execute $pol$
      create policy "Owners can upload own verification documents"
        on storage.objects
        for insert
        to authenticated
        with check (
          bucket_id = 'verification-documents'
          and (storage.foldername(name))[1] = auth.uid()::text
        )
    $pol$;

    execute 'drop policy if exists "Owners and admins can view verification documents" on storage.objects';
    execute $pol$
      create policy "Owners and admins can view verification documents"
        on storage.objects
        for select
        to authenticated
        using (
          bucket_id = 'verification-documents'
          and (
            (storage.foldername(name))[1] = auth.uid()::text
            or public.current_user_is_admin()
          )
        )
    $pol$;
  end if;
end
$$;

-- =============================================================================
-- 6. Rule-Based Fraud Alerts Table
-- =============================================================================
create table if not exists public.fraud_alerts (
  id uuid primary key default gen_random_uuid(),
  signal_type text not null check (
    signal_type in (
      'repeated_account_pattern',
      'excessive_cancellations',
      'multiple_reports_against_user',
      'suspicious_messaging_burst',
      'repeated_failed_verifications',
      'duplicated_vehicle_listings'
    )
  ),
  severity public.fraud_signal_severity not null default 'medium',
  status public.fraud_alert_status not null default 'open',
  target_user_id uuid references public.profiles(id) on delete set null,
  related_entity_type text,
  related_entity_id uuid,
  fingerprint text not null,
  reason text not null check (char_length(reason) between 5 and 600),
  evidence_summary jsonb not null default '{}'::jsonb,
  review_notes text check (review_notes is null or char_length(review_notes) <= 1000),
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create unique index if not exists uq_fraud_alerts_active_fingerprint
  on public.fraud_alerts (fingerprint)
  where status in ('open', 'reviewed');

create index if not exists idx_fraud_alerts_status_severity
  on public.fraud_alerts (status, severity desc, created_at desc);

create index if not exists idx_fraud_alerts_target_user
  on public.fraud_alerts (target_user_id, created_at desc);

drop trigger if exists trg_fraud_alerts_updated_at on public.fraud_alerts;
create trigger trg_fraud_alerts_updated_at
  before update on public.fraud_alerts
  for each row
  execute function public.set_updated_at();

alter table public.fraud_alerts enable row level security;
alter table public.fraud_alerts force row level security;

revoke all on public.fraud_alerts from anon, authenticated;
grant select on public.fraud_alerts to authenticated;

drop policy if exists "Only admins can view fraud alerts" on public.fraud_alerts;
create policy "Only admins can view fraud alerts"
  on public.fraud_alerts
  for select
  to authenticated
  using (public.current_user_is_admin());

-- =============================================================================
-- 7. Server-Side Admin RPCs & Verification Submission RPC
-- =============================================================================

-- 7.1 Real Dashboard Summary KPIs
create or replace function public.get_admin_dashboard_summary()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  farmer_cnt integer := 0;
  labour_cnt integer := 0;
  owner_cnt integer := 0;
  admin_cnt integer := 0;
  suspended_cnt integer := 0;
  pending_verif integer := 0;
  pending_vdocs integer := 0;
  active_posts integer := 0;
  active_vehicles integer := 0;
  open_reports integer := 0;
  open_fraud integer := 0;
  wb_stats jsonb;
  vb_stats jsonb;
  wb_disputed integer := 0;
  vb_disputed integer := 0;
begin
  if not public.current_user_is_admin() then
    raise exception 'Forbidden: admin access required' using errcode = '42501';
  end if;

  select
    count(*) filter (where role = 'farmer')::integer,
    count(*) filter (where role = 'labour')::integer,
    count(*) filter (where role = 'vehicle_owner')::integer,
    count(*) filter (where role = 'admin')::integer,
    count(*) filter (where is_active = false)::integer
  into farmer_cnt, labour_cnt, owner_cnt, admin_cnt, suspended_cnt
  from public.profiles;

  select count(*)::integer into pending_verif
  from public.verification_requests
  where status in ('pending', 'needs_info');

  select count(*)::integer into pending_vdocs
  from public.vehicle_private_documents
  where review_status in ('pending', 'needs_info');

  select count(*)::integer into active_posts
  from public.work_posts
  where status in ('published', 'in_progress');

  select count(*)::integer into active_vehicles
  from public.vehicles
  where listing_status = 'active';

  select
    jsonb_build_object(
      'total', count(*)::integer,
      'pending_confirmation', count(*) filter (where status = 'pending_confirmation')::integer,
      'confirmed', count(*) filter (where status = 'confirmed')::integer,
      'in_progress', count(*) filter (where status = 'in_progress')::integer,
      'completed', count(*) filter (where status = 'completed')::integer,
      'cancelled', count(*) filter (where status = 'cancelled')::integer,
      'disputed', count(*) filter (where status = 'disputed')::integer
    ),
    count(*) filter (where status = 'disputed')::integer
  into wb_stats, wb_disputed
  from public.work_bookings;

  select
    jsonb_build_object(
      'total', count(*)::integer,
      'pending', count(*) filter (where status = 'pending')::integer,
      'accepted', count(*) filter (where status = 'accepted')::integer,
      'confirmed', count(*) filter (where status = 'confirmed')::integer,
      'in_progress', count(*) filter (where status = 'in_progress')::integer,
      'completed', count(*) filter (where status = 'completed')::integer,
      'cancelled', count(*) filter (where status = 'cancelled')::integer,
      'disputed', count(*) filter (where status = 'disputed')::integer
    ),
    count(*) filter (where status = 'disputed')::integer
  into vb_stats, vb_disputed
  from public.vehicle_bookings;

  select count(*)::integer into open_reports
  from public.chat_reports
  where status in ('open', 'reviewed');

  select count(*)::integer into open_fraud
  from public.fraud_alerts
  where status in ('open', 'reviewed');

  return jsonb_build_object(
    'usersByRole', jsonb_build_object(
      'farmer', farmer_cnt,
      'labour', labour_cnt,
      'vehicle_owner', owner_cnt,
      'admin', admin_cnt,
      'total', farmer_cnt + labour_cnt + owner_cnt + admin_cnt,
      'suspended', suspended_cnt
    ),
    'pendingVerifications', pending_verif,
    'pendingVehicleDocs', pending_vdocs,
    'activeWorkPosts', active_posts,
    'activeVehicleListings', active_vehicles,
    'workBookings', wb_stats,
    'vehicleBookings', vb_stats,
    'openChatReports', open_reports,
    'openDisputes', wb_disputed + vb_disputed,
    'openFraudAlerts', open_fraud
  );
end;
$$;

revoke all on function public.get_admin_dashboard_summary() from public, anon;
grant execute on function public.get_admin_dashboard_summary() to authenticated;

-- 7.2 User Directory & Suspension
create or replace function public.admin_list_users(
  filter_role text default 'all',
  filter_active text default 'all',
  search_query text default null,
  limit_count integer default 50,
  offset_count integer default 0
)
returns table (
  id uuid,
  full_name text,
  email text,
  phone_masked text,
  role public.user_role,
  role_verified boolean,
  is_active boolean,
  state text,
  district text,
  taluk text,
  village text,
  suspended_reason text,
  suspended_at timestamptz,
  created_at timestamptz,
  open_reports_count bigint,
  open_fraud_alerts_count bigint
)
language plpgsql
security definer
set search_path = public
as $$
declare
  safe_limit integer := greatest(1, least(coalesce(limit_count, 50), 100));
  safe_offset integer := greatest(0, coalesce(offset_count, 0));
  clean_search text := nullif(lower(trim(coalesce(search_query, ''))), '');
begin
  if not public.current_user_is_admin() then
    raise exception 'Forbidden: admin access required' using errcode = '42501';
  end if;

  return query
  select
    p.id,
    p.full_name,
    p.email,
    public.mask_phone_number(p.phone) as phone_masked,
    p.role,
    p.role_verified,
    p.is_active,
    p.state,
    p.district,
    p.taluk,
    p.village,
    p.suspended_reason,
    p.suspended_at,
    p.created_at,
    (select count(*) from public.chat_reports cr where cr.reported_user_id = p.id and cr.status in ('open', 'reviewed')) as open_reports_count,
    (select count(*) from public.fraud_alerts fa where fa.target_user_id = p.id and fa.status in ('open', 'reviewed')) as open_fraud_alerts_count
  from public.profiles p
  where
    (filter_role is null or filter_role = 'all' or p.role::text = filter_role)
    and (
      filter_active is null
      or filter_active = 'all'
      or (filter_active = 'active' and p.is_active = true)
      or (filter_active = 'suspended' and p.is_active = false)
    )
    and (
      clean_search is null
      or lower(p.full_name) like '%' || clean_search || '%'
      or lower(coalesce(p.email, '')) like '%' || clean_search || '%'
      or lower(coalesce(p.district, '')) like '%' || clean_search || '%'
    )
  order by p.created_at desc
  limit safe_limit
  offset safe_offset;
end;
$$;

revoke all on function public.admin_list_users(text, text, text, integer, integer) from public, anon;
grant execute on function public.admin_list_users(text, text, text, integer, integer) to authenticated;

create or replace function public.admin_set_user_suspension(
  target_user_id uuid,
  next_active boolean,
  reason_text text
)
returns public.profiles
language plpgsql
security definer
set search_path = public
as $$
declare
  caller_id uuid := auth.uid();
  clean_reason text := nullif(trim(coalesce(reason_text, '')), '');
  target_rec public.profiles;
  updated_rec public.profiles;
begin
  if not public.current_user_is_admin() then
    raise exception 'Forbidden: admin access required' using errcode = '42501';
  end if;

  if target_user_id = caller_id then
    raise exception 'Admins cannot suspend or modify their own active status'
      using errcode = '22023';
  end if;

  if clean_reason is null or char_length(clean_reason) < 3 then
    raise exception 'A clear moderation reason (at least 3 characters) is required'
      using errcode = '22023';
  end if;

  select * into target_rec
  from public.profiles
  where id = target_user_id
  for update;

  if not found then
    raise exception 'Target user profile not found' using errcode = 'P0002';
  end if;

  if target_rec.role = 'admin' and next_active = false then
    raise exception 'Admin accounts cannot be suspended via standard moderation'
      using errcode = '42501';
  end if;

  update public.profiles
  set
    is_active = next_active,
    suspended_reason = case when next_active = false then left(clean_reason, 500) else null end,
    suspended_at = case when next_active = false then timezone('utc', now()) else null end,
    suspended_by = case when next_active = false then caller_id else null end,
    updated_at = timezone('utc', now())
  where id = target_user_id
  returning * into updated_rec;

  perform public.append_admin_audit_log(
    caller_id,
    case when next_active then 'user_restored' else 'user_suspended' end,
    'profile',
    target_user_id,
    target_user_id,
    case when next_active then 'restored' else 'suspended' end,
    clean_reason,
    jsonb_build_object('previous_active', target_rec.is_active)
  );

  perform public.emit_admin_user_notification(
    target_user_id,
    caller_id,
    'account_moderation',
    case when next_active then 'Account restored' else 'Account suspended' end,
    case when next_active then 'Your account access has been restored after review.' else 'Your account was suspended by moderation review.' end,
    format('acct:%s:%s:%s', target_user_id, case when next_active then 'restored' else 'suspended' end, extract(epoch from timezone('utc', now()))::bigint)
  );

  return updated_rec;
end;
$$;

revoke all on function public.admin_set_user_suspension(uuid, boolean, text) from public, anon;
grant execute on function public.admin_set_user_suspension(uuid, boolean, text) to authenticated;

-- 7.3 User Verification Submission & Admin Decision
create or replace function public.submit_user_verification_request(
  submission_notes_text text default null,
  doc_paths text[] default '{}'
)
returns public.verification_requests
language plpgsql
security definer
set search_path = public
as $$
declare
  caller_id uuid := auth.uid();
  caller_prof public.profiles;
  clean_notes text := nullif(trim(coalesce(submission_notes_text, '')), '');
  clean_paths text[] := '{}';
  p text;
  existing_req public.verification_requests;
  result_req public.verification_requests;
begin
  if caller_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  select * into caller_prof
  from public.profiles
  where id = caller_id
  for update;

  if not found or not caller_prof.is_active then
    raise exception 'Active account required to request verification' using errcode = '42501';
  end if;

  if caller_prof.role = 'admin' then
    raise exception 'Admins do not submit verification requests' using errcode = '22023';
  end if;

  -- Validate every supplied storage path strictly belongs to caller folder
  if doc_paths is not null then
    foreach p in array doc_paths loop
      if trim(coalesce(p, '')) <> '' then
        if left(trim(p), char_length(caller_id::text) + 1) <> (caller_id::text || '/') then
          raise exception 'Unauthorized verification document path reference' using errcode = '42501';
        end if;
        clean_paths := array_append(clean_paths, trim(p));
      end if;
    end loop;
  end if;

  if array_length(clean_paths, 1) > 4 then
    raise exception 'Maximum 4 verification documents allowed per request' using errcode = '22023';
  end if;

  -- Note: Submitting documents or requests NEVER sets role_verified = true automatically!
  select * into existing_req
  from public.verification_requests
  where user_id = caller_id
    and status in ('pending', 'needs_info')
  limit 1
  for update;

  if found then
    update public.verification_requests
    set
      status = 'pending'::public.verification_request_status,
      submission_notes = coalesce(left(clean_notes, 1000), submission_notes),
      document_paths = case when cardinality(clean_paths) > 0 then clean_paths else document_paths end,
      updated_at = timezone('utc', now())
    where id = existing_req.id
    returning * into result_req;
  else
    insert into public.verification_requests (
      user_id,
      requested_role,
      status,
      submission_notes,
      document_paths
    )
    values (
      caller_id,
      caller_prof.role,
      'pending'::public.verification_request_status,
      left(clean_notes, 1000),
      clean_paths
    )
    returning * into result_req;
  end if;

  return result_req;
end;
$$;

revoke all on function public.submit_user_verification_request(text, text[]) from public, anon;
grant execute on function public.submit_user_verification_request(text, text[]) to authenticated;

create or replace function public.admin_list_verification_requests(
  filter_status text default 'all',
  limit_count integer default 50,
  offset_count integer default 0
)
returns table (
  id uuid,
  user_id uuid,
  full_name text,
  email text,
  phone_masked text,
  requested_role public.user_role,
  current_verified boolean,
  is_active boolean,
  state text,
  district text,
  taluk text,
  village text,
  status public.verification_request_status,
  submission_notes text,
  document_paths text[],
  admin_notes text,
  decision_reason text,
  reviewed_by uuid,
  reviewed_at timestamptz,
  created_at timestamptz,
  updated_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
declare
  safe_limit integer := greatest(1, least(coalesce(limit_count, 50), 100));
  safe_offset integer := greatest(0, coalesce(offset_count, 0));
begin
  if not public.current_user_is_admin() then
    raise exception 'Forbidden: admin access required' using errcode = '42501';
  end if;

  return query
  select
    vr.id,
    vr.user_id,
    p.full_name,
    p.email,
    public.mask_phone_number(p.phone) as phone_masked,
    vr.requested_role,
    p.role_verified as current_verified,
    p.is_active,
    p.state,
    p.district,
    p.taluk,
    p.village,
    vr.status,
    vr.submission_notes,
    vr.document_paths,
    vr.admin_notes,
    vr.decision_reason,
    vr.reviewed_by,
    vr.reviewed_at,
    vr.created_at,
    vr.updated_at
  from public.verification_requests vr
  join public.profiles p on p.id = vr.user_id
  where filter_status is null or filter_status = 'all' or vr.status::text = filter_status
  order by
    case when vr.status in ('pending', 'needs_info') then 0 else 1 end asc,
    vr.created_at desc
  limit safe_limit
  offset safe_offset;
end;
$$;

revoke all on function public.admin_list_verification_requests(text, integer, integer) from public, anon;
grant execute on function public.admin_list_verification_requests(text, integer, integer) to authenticated;

create or replace function public.admin_review_verification(
  target_request_id uuid,
  next_status public.verification_request_status,
  reason_text text default null,
  notes_text text default null
)
returns public.verification_requests
language plpgsql
security definer
set search_path = public
as $$
declare
  caller_id uuid := auth.uid();
  clean_reason text := nullif(trim(coalesce(reason_text, '')), '');
  clean_notes text := nullif(trim(coalesce(notes_text, '')), '');
  vr_rec public.verification_requests;
  updated_vr public.verification_requests;
  audit_action text;
begin
  if not public.current_user_is_admin() then
    raise exception 'Forbidden: admin access required' using errcode = '42501';
  end if;

  if next_status = 'pending' then
    raise exception 'Verification decision must be approved, rejected, or needs_info'
      using errcode = '22023';
  end if;

  if next_status in ('rejected', 'needs_info') and (clean_reason is null or char_length(clean_reason) < 3) then
    raise exception 'A clear reason is required when rejecting or requesting more info'
      using errcode = '22023';
  end if;

  select * into vr_rec
  from public.verification_requests
  where id = target_request_id
  for update;

  if not found then
    raise exception 'Verification request not found' using errcode = 'P0002';
  end if;

  update public.verification_requests
  set
    status = next_status,
    decision_reason = left(clean_reason, 1000),
    admin_notes = left(clean_notes, 1000),
    reviewed_by = caller_id,
    reviewed_at = timezone('utc', now()),
    updated_at = timezone('utc', now())
  where id = target_request_id
  returning * into updated_vr;

  if next_status = 'approved' then
    update public.profiles
    set role_verified = true, updated_at = timezone('utc', now())
    where id = vr_rec.user_id;
    audit_action := 'user_verified';
  elsif next_status = 'rejected' then
    update public.profiles
    set role_verified = false, updated_at = timezone('utc', now())
    where id = vr_rec.user_id;
    audit_action := 'user_verification_rejected';
  else
    audit_action := 'user_verification_needs_info';
  end if;

  perform public.append_admin_audit_log(
    caller_id,
    audit_action,
    'verification_request',
    target_request_id,
    vr_rec.user_id,
    next_status::text,
    clean_reason,
    jsonb_build_object('requested_role', vr_rec.requested_role, 'previous_status', vr_rec.status)
  );

  perform public.emit_admin_user_notification(
    vr_rec.user_id,
    caller_id,
    'verification_review',
    case
      when next_status = 'approved' then 'Profile verification approved'
      when next_status = 'rejected' then 'Profile verification rejected'
      else 'Additional verification details needed'
    end,
    case
      when next_status = 'approved' then 'Your Agro Setu profile is now verified.'
      when next_status = 'rejected' then format('Verification update: %s', clean_reason)
      else format('Moderator requested more info: %s', clean_reason)
    end,
    format('verif:%s:%s:%s', target_request_id, next_status::text, extract(epoch from timezone('utc', now()))::bigint)
  );

  return updated_vr;
end;
$$;

revoke all on function public.admin_review_verification(
  uuid, public.verification_request_status, text, text
) from public, anon;
grant execute on function public.admin_review_verification(
  uuid, public.verification_request_status, text, text
) to authenticated;

-- 7.4 Vehicle Document Moderation + Mandatory Access Audit
create or replace function public.admin_list_vehicle_documents(
  filter_status text default 'all',
  limit_count integer default 50,
  offset_count integer default 0
)
returns table (
  id uuid,
  vehicle_id uuid,
  vehicle_title text,
  vehicle_category public.vehicle_category,
  brand text,
  model text,
  manufacturing_year integer,
  registration_verified boolean,
  listing_status public.vehicle_listing_status,
  owner_id uuid,
  owner_name text,
  owner_verified boolean,
  document_type text,
  registration_number text,
  storage_path text,
  mime_type text,
  file_size_bytes integer,
  review_status public.vehicle_doc_review_status,
  review_notes text,
  reviewed_by uuid,
  reviewed_at timestamptz,
  created_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
declare
  safe_limit integer := greatest(1, least(coalesce(limit_count, 50), 100));
  safe_offset integer := greatest(0, coalesce(offset_count, 0));
begin
  if not public.current_user_is_admin() then
    raise exception 'Forbidden: admin access required' using errcode = '42501';
  end if;

  return query
  select
    d.id,
    d.vehicle_id,
    v.title as vehicle_title,
    v.category as vehicle_category,
    v.brand,
    v.model,
    v.manufacturing_year,
    v.registration_verified,
    v.listing_status,
    d.owner_id,
    p.full_name as owner_name,
    p.role_verified as owner_verified,
    d.document_type,
    d.registration_number,
    d.storage_path,
    d.mime_type,
    d.file_size_bytes,
    d.review_status,
    d.review_notes,
    d.reviewed_by,
    d.reviewed_at,
    d.created_at
  from public.vehicle_private_documents d
  join public.vehicles v on v.id = d.vehicle_id
  join public.profiles p on p.id = d.owner_id
  where filter_status is null or filter_status = 'all' or d.review_status::text = filter_status
  order by
    case when d.review_status in ('pending', 'needs_info') then 0 else 1 end asc,
    d.created_at desc
  limit safe_limit
  offset safe_offset;
end;
$$;

revoke all on function public.admin_list_vehicle_documents(text, integer, integer) from public, anon;
grant execute on function public.admin_list_vehicle_documents(text, integer, integer) to authenticated;

create or replace function public.admin_log_vehicle_document_access(
  target_doc_id uuid
)
returns table (
  id uuid,
  vehicle_id uuid,
  owner_id uuid,
  document_type text,
  storage_path text
)
language plpgsql
security definer
set search_path = public
as $$
declare
  caller_id uuid := auth.uid();
  doc_rec public.vehicle_private_documents;
begin
  if not public.current_user_is_admin() then
    raise exception 'Forbidden: admin access required' using errcode = '42501';
  end if;

  select * into doc_rec
  from public.vehicle_private_documents d
  where d.id = target_doc_id;

  if not found then
    raise exception 'Private vehicle document not found' using errcode = 'P0002';
  end if;

  perform public.append_admin_audit_log(
    caller_id,
    'vehicle_doc_viewed',
    'vehicle_document',
    doc_rec.id,
    doc_rec.owner_id,
    'signed_url_issued',
    'Admin accessed short-lived private vehicle document signed URL',
    jsonb_build_object(
      'vehicle_id', doc_rec.vehicle_id,
      'document_type', doc_rec.document_type
    )
  );

  return query
  select
    doc_rec.id,
    doc_rec.vehicle_id,
    doc_rec.owner_id,
    doc_rec.document_type,
    doc_rec.storage_path;
end;
$$;

revoke all on function public.admin_log_vehicle_document_access(uuid) from public, anon;
grant execute on function public.admin_log_vehicle_document_access(uuid) to authenticated;

create or replace function public.admin_review_vehicle_document(
  target_doc_id uuid,
  next_status public.vehicle_doc_review_status,
  reason_text text default null
)
returns public.vehicle_private_documents
language plpgsql
security definer
set search_path = public
as $$
declare
  caller_id uuid := auth.uid();
  clean_reason text := nullif(trim(coalesce(reason_text, '')), '');
  doc_rec public.vehicle_private_documents;
  updated_doc public.vehicle_private_documents;
  has_approved_rc boolean := false;
  audit_act text;
begin
  if not public.current_user_is_admin() then
    raise exception 'Forbidden: admin access required' using errcode = '42501';
  end if;

  if next_status = 'pending' then
    raise exception 'Review decision must be approved, rejected, or needs_info'
      using errcode = '22023';
  end if;

  if next_status in ('rejected', 'needs_info') and (clean_reason is null or char_length(clean_reason) < 3) then
    raise exception 'A clear reason is required when rejecting or requesting updated documents'
      using errcode = '22023';
  end if;

  select * into doc_rec
  from public.vehicle_private_documents
  where id = target_doc_id
  for update;

  if not found then
    raise exception 'Vehicle private document not found' using errcode = 'P0002';
  end if;

  update public.vehicle_private_documents
  set
    review_status = next_status,
    review_notes = left(clean_reason, 1000),
    reviewed_by = caller_id,
    reviewed_at = timezone('utc', now())
  where id = target_doc_id
  returning * into updated_doc;

  -- Registration verified strictly reflects approved RC document state
  select exists (
    select 1
    from public.vehicle_private_documents d
    where d.vehicle_id = doc_rec.vehicle_id
      and d.document_type = 'rc'
      and d.review_status = 'approved'
  )
  into has_approved_rc;

  update public.vehicles
  set
    registration_verified = has_approved_rc,
    updated_at = timezone('utc', now())
  where id = doc_rec.vehicle_id;

  audit_act := case
    when next_status = 'approved' then 'vehicle_doc_approved'
    when next_status = 'rejected' then 'vehicle_doc_rejected'
    else 'vehicle_doc_needs_info'
  end;

  perform public.append_admin_audit_log(
    caller_id,
    audit_act,
    'vehicle_document',
    target_doc_id,
    doc_rec.owner_id,
    next_status::text,
    clean_reason,
    jsonb_build_object(
      'vehicle_id', doc_rec.vehicle_id,
      'document_type', doc_rec.document_type,
      'registration_verified_after', has_approved_rc
    )
  );

  perform public.emit_admin_user_notification(
    doc_rec.owner_id,
    caller_id,
    'vehicle_document_review',
    case
      when next_status = 'approved' then 'Vehicle document approved'
      when next_status = 'rejected' then 'Vehicle document rejected'
      else 'Vehicle document re-upload requested'
    end,
    case
      when next_status = 'approved' then format('Your vehicle %s document was approved.', upper(doc_rec.document_type))
      else format('Vehicle document (%s) review: %s', upper(doc_rec.document_type), clean_reason)
    end,
    format('vdoc:%s:%s:%s', target_doc_id, next_status::text, extract(epoch from timezone('utc', now()))::bigint)
  );

  return updated_doc;
end;
$$;

revoke all on function public.admin_review_vehicle_document(
  uuid, public.vehicle_doc_review_status, text
) from public, anon;
grant execute on function public.admin_review_vehicle_document(
  uuid, public.vehicle_doc_review_status, text
) to authenticated;

-- 7.5 Chat Reports Moderation Queue (admin-only evidence visibility)
create or replace function public.admin_list_chat_reports(
  filter_status text default 'all',
  limit_count integer default 50,
  offset_count integer default 0
)
returns table (
  id uuid,
  reporter_id uuid,
  reporter_name text,
  reported_user_id uuid,
  reported_user_name text,
  reported_user_active boolean,
  conversation_id uuid,
  message_id uuid,
  reason_code public.chat_report_reason,
  details text,
  evidence_snapshot jsonb,
  status public.chat_report_status,
  moderation_notes text,
  moderation_action text,
  reviewed_by uuid,
  reviewed_at timestamptz,
  created_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
declare
  safe_limit integer := greatest(1, least(coalesce(limit_count, 50), 100));
  safe_offset integer := greatest(0, coalesce(offset_count, 0));
begin
  if not public.current_user_is_admin() then
    raise exception 'Forbidden: admin access required' using errcode = '42501';
  end if;

  return query
  select
    r.id,
    r.reporter_id,
    rep.full_name as reporter_name,
    r.reported_user_id,
    tgt.full_name as reported_user_name,
    tgt.is_active as reported_user_active,
    r.conversation_id,
    r.message_id,
    r.reason_code,
    r.details,
    r.evidence_snapshot,
    r.status,
    r.moderation_notes,
    r.moderation_action,
    r.reviewed_by,
    r.reviewed_at,
    r.created_at
  from public.chat_reports r
  join public.profiles rep on rep.id = r.reporter_id
  join public.profiles tgt on tgt.id = r.reported_user_id
  where filter_status is null or filter_status = 'all' or r.status::text = filter_status
  order by
    case when r.status in ('open', 'reviewed') then 0 else 1 end asc,
    r.created_at desc
  limit safe_limit
  offset safe_offset;
end;
$$;

revoke all on function public.admin_list_chat_reports(text, integer, integer) from public, anon;
grant execute on function public.admin_list_chat_reports(text, integer, integer) to authenticated;

create or replace function public.admin_moderate_chat_report(
  target_report_id uuid,
  next_status public.chat_report_status,
  notes_text text default null,
  account_action text default 'none'
)
returns public.chat_reports
language plpgsql
security definer
set search_path = public
as $$
declare
  caller_id uuid := auth.uid();
  clean_notes text := nullif(trim(coalesce(notes_text, '')), '');
  clean_action text := coalesce(nullif(trim(coalesce(account_action, 'none')), ''), 'none');
  rep_rec public.chat_reports;
  updated_rep public.chat_reports;
  tgt_profile public.profiles;
  audit_act text;
begin
  if not public.current_user_is_admin() then
    raise exception 'Forbidden: admin access required' using errcode = '42501';
  end if;

  if next_status = 'open' then
    raise exception 'Report decision must be reviewed, resolved, or dismissed'
      using errcode = '22023';
  end if;

  if next_status in ('resolved', 'dismissed') and (clean_notes is null or char_length(clean_notes) < 3) then
    raise exception 'A moderation reason/note is required when resolving or dismissing a report'
      using errcode = '22023';
  end if;

  if clean_action not in ('none', 'warned', 'suspend_reported', 'restore_reported') then
    raise exception 'Unsupported moderation action: %', clean_action using errcode = '22023';
  end if;

  select * into rep_rec
  from public.chat_reports
  where id = target_report_id
  for update;

  if not found then
    raise exception 'Chat report not found' using errcode = 'P0002';
  end if;

  -- Note: Never modify evidence_snapshot; trigger enforces immutability
  update public.chat_reports
  set
    status = next_status,
    moderation_notes = left(clean_notes, 1000),
    moderation_action = clean_action,
    reviewed_by = caller_id,
    reviewed_at = timezone('utc', now())
  where id = target_report_id
  returning * into updated_rep;

  if clean_action in ('suspend_reported', 'restore_reported') then
    select * into tgt_profile
    from public.profiles
    where id = rep_rec.reported_user_id;

    if tgt_profile.role = 'admin' and clean_action = 'suspend_reported' then
      raise exception 'Admin accounts cannot be suspended via chat moderation'
        using errcode = '42501';
    end if;

    perform public.admin_set_user_suspension(
      rep_rec.reported_user_id,
      clean_action = 'restore_reported',
      coalesce(clean_notes, format('Chat report moderation (%s)', target_report_id))
    );
  elsif clean_action = 'warned' then
    perform public.emit_admin_user_notification(
      rep_rec.reported_user_id,
      caller_id,
      'moderation_warning',
      'Community safety warning',
      'A recent conversation triggered a moderation warning. Please follow Agro Setu guidelines.',
      format('chat_warn:%s:%s', target_report_id, extract(epoch from timezone('utc', now()))::bigint)
    );
  end if;

  audit_act := case
    when next_status = 'resolved' then 'chat_report_resolved'
    when next_status = 'dismissed' then 'chat_report_dismissed'
    else 'chat_report_reviewed'
  end;

  perform public.append_admin_audit_log(
    caller_id,
    audit_act,
    'chat_report',
    target_report_id,
    rep_rec.reported_user_id,
    next_status::text,
    clean_notes,
    jsonb_build_object('account_action', clean_action, 'conversation_id', rep_rec.conversation_id)
  );

  return updated_rep;
end;
$$;

revoke all on function public.admin_moderate_chat_report(
  uuid, public.chat_report_status, text, text
) from public, anon;
grant execute on function public.admin_moderate_chat_report(
  uuid, public.chat_report_status, text, text
) to authenticated;

-- 7.6 Booking Dispute Queue & Audited Resolution (reuses Phase 5 & Phase 7 RPCs)
create or replace function public.admin_list_booking_disputes(
  booking_kind text default 'all',
  limit_count integer default 50,
  offset_count integer default 0
)
returns table (
  booking_kind_out text,
  booking_id uuid,
  title text,
  farmer_id uuid,
  farmer_name text,
  counterpart_id uuid,
  counterpart_name text,
  counterpart_role public.user_role,
  agreed_amount numeric,
  rate_unit text,
  dispute_reason text,
  disputed_at timestamptz,
  created_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
declare
  safe_limit integer := greatest(1, least(coalesce(limit_count, 50), 100));
  safe_offset integer := greatest(0, coalesce(offset_count, 0));
begin
  if not public.current_user_is_admin() then
    raise exception 'Forbidden: admin access required' using errcode = '42501';
  end if;

  return query
  select
    'work'::text as booking_kind_out,
    wb.id as booking_id,
    wp.title,
    wb.farmer_id,
    fp.full_name as farmer_name,
    wb.labour_id as counterpart_id,
    lp.full_name as counterpart_name,
    'labour'::public.user_role as counterpart_role,
    wb.agreed_wage_amount as agreed_amount,
    wb.agreed_wage_type::text as rate_unit,
    wb.dispute_reason,
    wb.disputed_at,
    wb.created_at
  from public.work_bookings wb
  join public.work_posts wp on wp.id = wb.work_post_id
  join public.profiles fp on fp.id = wb.farmer_id
  join public.profiles lp on lp.id = wb.labour_id
  where wb.status = 'disputed'
    and (booking_kind is null or booking_kind = 'all' or booking_kind = 'work')

  union all

  select
    'vehicle'::text as booking_kind_out,
    vb.id as booking_id,
    v.title,
    vb.farmer_id,
    fp.full_name as farmer_name,
    vb.owner_id as counterpart_id,
    op.full_name as counterpart_name,
    'vehicle_owner'::public.user_role as counterpart_role,
    vb.agreed_rental_amount as agreed_amount,
    vb.rental_pricing_type::text as rate_unit,
    vb.dispute_reason,
    vb.disputed_at,
    vb.created_at
  from public.vehicle_bookings vb
  join public.vehicles v on v.id = vb.vehicle_id
  join public.profiles fp on fp.id = vb.farmer_id
  join public.profiles op on op.id = vb.owner_id
  where vb.status = 'disputed'
    and (booking_kind is null or booking_kind = 'all' or booking_kind = 'vehicle')

  order by disputed_at desc nulls last, created_at desc
  limit safe_limit
  offset safe_offset;
end;
$$;

revoke all on function public.admin_list_booking_disputes(text, integer, integer) from public, anon;
grant execute on function public.admin_list_booking_disputes(text, integer, integer) to authenticated;

create or replace function public.admin_resolve_booking_dispute(
  booking_kind text,
  target_booking_id uuid,
  decision_action text,
  reason_text text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  caller_id uuid := auth.uid();
  clean_reason text := nullif(trim(coalesce(reason_text, '')), '');
  resolved_wb public.work_bookings;
  resolved_vb public.vehicle_bookings;
begin
  if not public.current_user_is_admin() then
    raise exception 'Forbidden: admin access required' using errcode = '42501';
  end if;

  if decision_action not in ('resolve_complete', 'resolve_cancel') then
    raise exception 'Unsupported dispute decision: %', decision_action using errcode = '22023';
  end if;

  if clean_reason is null or char_length(clean_reason) < 3 then
    raise exception 'A dispute resolution reason (at least 3 characters) is required'
      using errcode = '22023';
  end if;

  if booking_kind = 'work' then
    resolved_wb := public.transition_booking_status(
      target_booking_id,
      decision_action,
      clean_reason,
      'disputed'::public.booking_status
    );

    perform public.append_admin_audit_log(
      caller_id,
      'work_dispute_resolved',
      'work_booking',
      resolved_wb.id,
      resolved_wb.farmer_id,
      resolved_wb.status::text,
      clean_reason,
      jsonb_build_object(
        'action', decision_action,
        'labour_id', resolved_wb.labour_id,
        'status_version', resolved_wb.status_version
      )
    );

    return jsonb_build_object(
      'bookingKind', 'work',
      'bookingId', resolved_wb.id,
      'status', resolved_wb.status
    );
  elsif booking_kind = 'vehicle' then
    resolved_vb := public.transition_vehicle_booking_status(
      target_booking_id,
      decision_action,
      clean_reason,
      'disputed'::public.vehicle_booking_status
    );

    perform public.append_admin_audit_log(
      caller_id,
      'vehicle_dispute_resolved',
      'vehicle_booking',
      resolved_vb.id,
      resolved_vb.farmer_id,
      resolved_vb.status::text,
      clean_reason,
      jsonb_build_object(
        'action', decision_action,
        'owner_id', resolved_vb.owner_id,
        'status_version', resolved_vb.status_version
      )
    );

    return jsonb_build_object(
      'bookingKind', 'vehicle',
      'bookingId', resolved_vb.id,
      'status', resolved_vb.status
    );
  else
    raise exception 'Unsupported booking kind: %', booking_kind using errcode = '22023';
  end if;
end;
$$;

revoke all on function public.admin_resolve_booking_dispute(text, uuid, text, text) from public, anon;
grant execute on function public.admin_resolve_booking_dispute(text, uuid, text, text) to authenticated;

-- 7.7 Explainable Rule-Based Fraud Detection Engine & Dismissal
create or replace function public.admin_scan_fraud_alerts()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  caller_id uuid := auth.uid();
  inserted_count integer := 0;
  delta integer := 0;
begin
  if not public.current_user_is_admin() then
    raise exception 'Forbidden: admin access required' using errcode = '42501';
  end if;

  -- Rule 1: Excessive booking cancellations (>= 3 across work & vehicle bookings in 30 days)
  insert into public.fraud_alerts (
    signal_type, severity, target_user_id, related_entity_type, related_entity_id,
    fingerprint, reason, evidence_summary
  )
  select
    'excessive_cancellations',
    case when cancel_total >= 5 then 'high'::public.fraud_signal_severity else 'medium'::public.fraud_signal_severity end,
    uid,
    'profile',
    uid,
    'excessive_cancellations:' || uid::text,
    format('Account has %s booking cancellations in the last 30 days.', cancel_total),
    jsonb_build_object('cancellations_30d', cancel_total)
  from (
    select cancelled_by as uid, count(*)::integer as cancel_total
    from (
      select cancelled_by from public.work_bookings
      where status = 'cancelled' and cancelled_by is not null
        and cancelled_at >= timezone('utc', now()) - interval '30 days'
      union all
      select cancelled_by from public.vehicle_bookings
      where status = 'cancelled' and cancelled_by is not null
        and cancelled_at >= timezone('utc', now()) - interval '30 days'
    ) c
    group by cancelled_by
    having count(*) >= 3
  ) flagged
  on conflict (fingerprint) where status in ('open', 'reviewed') do nothing;
  get diagnostics delta = row_count;
  inserted_count := inserted_count + delta;

  -- Rule 2: Multiple distinct reporters submitting chat reports against the same account
  insert into public.fraud_alerts (
    signal_type, severity, target_user_id, related_entity_type, related_entity_id,
    fingerprint, reason, evidence_summary
  )
  select
    'multiple_reports_against_user',
    case when reporter_count >= 3 then 'high'::public.fraud_signal_severity else 'medium'::public.fraud_signal_severity end,
    reported_user_id,
    'profile',
    reported_user_id,
    'multiple_reports:' || reported_user_id::text,
    format('%s distinct users reported this account in recent chat moderation reports.', reporter_count),
    jsonb_build_object('distinct_reporters_60d', reporter_count, 'total_reports', total_reports)
  from (
    select
      reported_user_id,
      count(distinct reporter_id)::integer as reporter_count,
      count(*)::integer as total_reports
    from public.chat_reports
    where created_at >= timezone('utc', now()) - interval '60 days'
    group by reported_user_id
    having count(distinct reporter_id) >= 2
  ) rpt
  on conflict (fingerprint) where status in ('open', 'reviewed') do nothing;
  get diagnostics delta = row_count;
  inserted_count := inserted_count + delta;

  -- Rule 3: Repeated failed verification attempts (>= 2 rejected requests/docs)
  insert into public.fraud_alerts (
    signal_type, severity, target_user_id, related_entity_type, related_entity_id,
    fingerprint, reason, evidence_summary
  )
  select
    'repeated_failed_verifications',
    'medium'::public.fraud_signal_severity,
    user_id,
    'profile',
    user_id,
    'failed_verifications:' || user_id::text,
    format('%s verification submissions were rejected.', fail_count),
    jsonb_build_object('rejected_count', fail_count)
  from (
    select user_id, count(*)::integer as fail_count
    from public.verification_requests
    where status = 'rejected'
    group by user_id
    having count(*) >= 2
  ) vf
  on conflict (fingerprint) where status in ('open', 'reviewed') do nothing;
  get diagnostics delta = row_count;
  inserted_count := inserted_count + delta;

  -- Rule 4: Suspiciously duplicated vehicle listings (identical RC number or same owner+specs >= 2)
  insert into public.fraud_alerts (
    signal_type, severity, target_user_id, related_entity_type, related_entity_id,
    fingerprint, reason, evidence_summary
  )
  select
    'duplicated_vehicle_listings',
    'high'::public.fraud_signal_severity,
    min_owner_id,
    'vehicle',
    min_vehicle_id,
    'dup_vehicle_rc:' || normalized_rc,
    format('Registration number pattern matches %s separate vehicle listings.', veh_count),
    jsonb_build_object('matching_listings', veh_count)
  from (
    select
      upper(regexp_replace(d.registration_number, '\s+', '', 'g')) as normalized_rc,
      count(distinct d.vehicle_id)::integer as veh_count,
      (array_agg(d.owner_id order by d.created_at asc))[1] as min_owner_id,
      (array_agg(d.vehicle_id order by d.created_at asc))[1] as min_vehicle_id
    from public.vehicle_private_documents d
    where d.registration_number is not null and char_length(trim(d.registration_number)) >= 4
    group by upper(regexp_replace(d.registration_number, '\s+', '', 'g'))
    having count(distinct d.vehicle_id) >= 2
  ) dup
  on conflict (fingerprint) where status in ('open', 'reviewed') do nothing;
  get diagnostics delta = row_count;
  inserted_count := inserted_count + delta;

  -- Rule 5: Suspicious messaging / repeated user blocks (>= 2 blocks by distinct users) or rapid burst (>= 60 msgs in 1h)
  insert into public.fraud_alerts (
    signal_type, severity, target_user_id, related_entity_type, related_entity_id,
    fingerprint, reason, evidence_summary
  )
  select
    'suspicious_messaging_burst',
    'low'::public.fraud_signal_severity,
    blocked_id,
    'profile',
    blocked_id,
    'msg_blocks:' || blocked_id::text,
    format('%s users recently blocked this account from messaging.', block_cnt),
    jsonb_build_object('blocks_received', block_cnt)
  from (
    select blocked_id, count(distinct blocker_id)::integer as block_cnt
    from public.user_blocks
    group by blocked_id
    having count(distinct blocker_id) >= 2
  ) blk
  on conflict (fingerprint) where status in ('open', 'reviewed') do nothing;
  get diagnostics delta = row_count;
  inserted_count := inserted_count + delta;

  insert into public.fraud_alerts (
    signal_type, severity, target_user_id, related_entity_type, related_entity_id,
    fingerprint, reason, evidence_summary
  )
  select
    'suspicious_messaging_burst',
    'medium'::public.fraud_signal_severity,
    sender_id,
    'profile',
    sender_id,
    'msg_burst_1h:' || sender_id::text || ':' || to_char(timezone('utc', now()), 'YYYYMMDDHH24'),
    format('High outbound message burst detected (%s messages in last 60 minutes).', msg_cnt),
    jsonb_build_object('messages_1h', msg_cnt)
  from (
    select sender_id, count(*)::integer as msg_cnt
    from public.chat_messages
    where created_at >= timezone('utc', now()) - interval '1 hour'
    group by sender_id
    having count(*) >= 60
  ) mb
  on conflict (fingerprint) where status in ('open', 'reviewed') do nothing;
  get diagnostics delta = row_count;
  inserted_count := inserted_count + delta;

  -- Rule 6: Repeated unverified account pattern in same district & normalized name within 24h
  insert into public.fraud_alerts (
    signal_type, severity, target_user_id, related_entity_type, related_entity_id,
    fingerprint, reason, evidence_summary
  )
  select
    'repeated_account_pattern',
    'low'::public.fraud_signal_severity,
    latest_id,
    'profile',
    latest_id,
    'acct_cluster:' || norm_name || ':' || norm_district,
    format('%s unverified accounts with similar registration details appeared in %s within 24h.', cluster_cnt, norm_district),
    jsonb_build_object('cluster_count_24h', cluster_cnt, 'district', norm_district)
  from (
    select
      lower(trim(full_name)) as norm_name,
      lower(trim(coalesce(district, ''))) as norm_district,
      count(*)::integer as cluster_cnt,
      (array_agg(id order by created_at desc))[1] as latest_id
    from public.profiles
    where role_verified = false
      and role <> 'admin'
      and district is not null
      and created_at >= timezone('utc', now()) - interval '24 hours'
    group by lower(trim(full_name)), lower(trim(coalesce(district, '')))
    having count(*) >= 3
  ) cl
  on conflict (fingerprint) where status in ('open', 'reviewed') do nothing;
  get diagnostics delta = row_count;
  inserted_count := inserted_count + delta;

  perform public.append_admin_audit_log(
    caller_id,
    'fraud_scan_run',
    'system',
    null,
    null,
    inserted_count::text,
    'Rule-based fraud scan executed',
    jsonb_build_object('new_alerts_created', inserted_count)
  );

  return inserted_count;
end;
$$;

revoke all on function public.admin_scan_fraud_alerts() from public, anon;
grant execute on function public.admin_scan_fraud_alerts() to authenticated;

create or replace function public.admin_list_fraud_alerts(
  filter_status text default 'all',
  limit_count integer default 50,
  offset_count integer default 0
)
returns table (
  id uuid,
  signal_type text,
  severity public.fraud_signal_severity,
  status public.fraud_alert_status,
  target_user_id uuid,
  target_user_name text,
  target_user_role public.user_role,
  target_user_active boolean,
  related_entity_type text,
  related_entity_id uuid,
  reason text,
  evidence_summary jsonb,
  review_notes text,
  reviewed_by uuid,
  reviewed_at timestamptz,
  created_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
declare
  safe_limit integer := greatest(1, least(coalesce(limit_count, 50), 100));
  safe_offset integer := greatest(0, coalesce(offset_count, 0));
begin
  if not public.current_user_is_admin() then
    raise exception 'Forbidden: admin access required' using errcode = '42501';
  end if;

  return query
  select
    f.id,
    f.signal_type,
    f.severity,
    f.status,
    f.target_user_id,
    p.full_name as target_user_name,
    p.role as target_user_role,
    p.is_active as target_user_active,
    f.related_entity_type,
    f.related_entity_id,
    f.reason,
    f.evidence_summary,
    f.review_notes,
    f.reviewed_by,
    f.reviewed_at,
    f.created_at
  from public.fraud_alerts f
  left join public.profiles p on p.id = f.target_user_id
  where filter_status is null or filter_status = 'all' or f.status::text = filter_status
  order by
    case when f.status in ('open', 'reviewed') then 0 else 1 end asc,
    f.severity desc,
    f.created_at desc
  limit safe_limit
  offset safe_offset;
end;
$$;

revoke all on function public.admin_list_fraud_alerts(text, integer, integer) from public, anon;
grant execute on function public.admin_list_fraud_alerts(text, integer, integer) to authenticated;

create or replace function public.admin_review_fraud_alert(
  target_alert_id uuid,
  next_status public.fraud_alert_status,
  notes_text text default null
)
returns public.fraud_alerts
language plpgsql
security definer
set search_path = public
as $$
declare
  caller_id uuid := auth.uid();
  clean_notes text := nullif(trim(coalesce(notes_text, '')), '');
  alert_rec public.fraud_alerts;
  updated_alert public.fraud_alerts;
  audit_act text;
begin
  if not public.current_user_is_admin() then
    raise exception 'Forbidden: admin access required' using errcode = '42501';
  end if;

  if next_status = 'open' then
    raise exception 'Review decision must be reviewed, dismissed_false_positive, or resolved'
      using errcode = '22023';
  end if;

  if next_status in ('dismissed_false_positive', 'resolved') and (clean_notes is null or char_length(clean_notes) < 3) then
    raise exception 'Please enter explanation notes when resolving or dismissing a fraud signal'
      using errcode = '22023';
  end if;

  select * into alert_rec
  from public.fraud_alerts
  where id = target_alert_id
  for update;

  if not found then
    raise exception 'Fraud alert not found' using errcode = 'P0002';
  end if;

  update public.fraud_alerts
  set
    status = next_status,
    review_notes = left(clean_notes, 1000),
    reviewed_by = caller_id,
    reviewed_at = timezone('utc', now()),
    updated_at = timezone('utc', now())
  where id = target_alert_id
  returning * into updated_alert;

  audit_act := case
    when next_status = 'dismissed_false_positive' then 'fraud_alert_dismissed'
    when next_status = 'resolved' then 'fraud_alert_resolved'
    else 'fraud_alert_reviewed'
  end;

  perform public.append_admin_audit_log(
    caller_id,
    audit_act,
    'fraud_alert',
    target_alert_id,
    alert_rec.target_user_id,
    next_status::text,
    clean_notes,
    jsonb_build_object('signal_type', alert_rec.signal_type, 'severity', alert_rec.severity)
  );

  return updated_alert;
end;
$$;

revoke all on function public.admin_review_fraud_alert(
  uuid, public.fraud_alert_status, text
) from public, anon;
grant execute on function public.admin_review_fraud_alert(
  uuid, public.fraud_alert_status, text
) to authenticated;

-- 7.8 Audit Logs Reader
create or replace function public.admin_list_audit_logs(
  filter_action text default 'all',
  limit_count integer default 80,
  offset_count integer default 0
)
returns table (
  id uuid,
  admin_id uuid,
  admin_name text,
  action_type text,
  entity_type text,
  entity_id uuid,
  target_user_id uuid,
  target_user_name text,
  decision text,
  reason text,
  metadata jsonb,
  created_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
declare
  safe_limit integer := greatest(1, least(coalesce(limit_count, 80), 150));
  safe_offset integer := greatest(0, coalesce(offset_count, 0));
begin
  if not public.current_user_is_admin() then
    raise exception 'Forbidden: admin access required' using errcode = '42501';
  end if;

  return query
  select
    l.id,
    l.admin_id,
    ap.full_name as admin_name,
    l.action_type,
    l.entity_type,
    l.entity_id,
    l.target_user_id,
    tp.full_name as target_user_name,
    l.decision,
    l.reason,
    l.metadata,
    l.created_at
  from public.admin_audit_logs l
  join public.profiles ap on ap.id = l.admin_id
  left join public.profiles tp on tp.id = l.target_user_id
  where filter_action is null or filter_action = 'all' or l.action_type = filter_action
  order by l.created_at desc
  limit safe_limit
  offset safe_offset;
end;
$$;

revoke all on function public.admin_list_audit_logs(text, integer, integer) from public, anon;
grant execute on function public.admin_list_audit_logs(text, integer, integer) to authenticated;

commit;
