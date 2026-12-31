-- Migration 0012: Fix 42702 ambiguous column reference "id" in public.report_chat_content
--
-- Root cause:
--   public.report_chat_content(uuid, public.chat_report_reason, text, uuid) declares
--   RETURNS TABLE (id uuid, reason_code public.chat_report_reason, status public.chat_report_status, created_at timestamptz).
--   In PL/pgSQL, RETURNS TABLE output columns introduce local OUT variables (`id`, `reason_code`,
--   `status`, `created_at`) across queries inside the function body. Migration 0008 queried
--   `public.conversations` and `public.chat_messages` with unqualified `where id = ...`, triggering
--   PostgreSQL SQLSTATE 42702 (`column reference "id" is ambiguous`).
--
-- Fix:
--   Alias tables explicitly (`c`, `m`, `cr`) and qualify every column reference while preserving
--   existing behavior, SECURITY DEFINER, `set search_path = public`, and function ACLs.

begin;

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

  select c.*
  into conv
  from public.conversations c
  where c.id = target_conversation_id;

  if not found then
    raise exception 'Conversation not found' using errcode = 'P0002';
  end if;

  if not public.is_conversation_participant(conv.id, caller_id) then
    raise exception 'Unauthorized: only participants can report content in this conversation'
      using errcode = '42501';
  end if;

  if char_length(clean_details) < 10 or char_length(clean_details) > 1000 then
    raise exception 'Report details must be between 10 and 1000 characters'
      using errcode = '22023';
  end if;

  reported_id := case
    when conv.booking_type = 'vehicle' then
      case when conv.farmer_id = caller_id then conv.vehicle_owner_id else conv.farmer_id end
    else
      case when conv.farmer_id = caller_id then conv.labour_id else conv.farmer_id end
  end;

  if target_message_id is not null then
    select m.*
    into msg_rec
    from public.chat_messages m
    where m.id = target_message_id
      and m.conversation_id = target_conversation_id;

    if not found then
      raise exception 'Reported message does not belong to this conversation'
        using errcode = '22023';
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

  insert into public.chat_reports as cr (
    reporter_id,
    reported_user_id,
    conversation_id,
    message_id,
    reason_code,
    details,
    evidence_snapshot
  )
  values (
    caller_id,
    reported_id,
    conv.id,
    target_message_id,
    target_reason,
    clean_details,
    evidence
  )
  returning cr.* into created_report;

  return query
  select
    created_report.id,
    created_report.reason_code,
    created_report.status,
    created_report.created_at;
end;
$$;

revoke all on function public.report_chat_content(
  uuid, public.chat_report_reason, text, uuid
) from public, anon;
grant execute on function public.report_chat_content(
  uuid, public.chat_report_reason, text, uuid
) to authenticated;

commit;
