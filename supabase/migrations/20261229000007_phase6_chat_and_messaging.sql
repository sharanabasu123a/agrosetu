-- Phase 6: Smart Chat & Messaging System (Conversations, Messages, Attachments, Read Receipts, Safety, Realtime)
-- Fixed stack: Supabase PostgreSQL + SSR + RLS + Storage + Realtime

begin;

-- 1. Enumerations for chat moderation & safety
do $$
begin
  if not exists (
    select 1 from pg_type t
    join pg_namespace n on n.oid = t.typnamespace
    where t.typname = 'chat_report_reason' and n.nspname = 'public'
  ) then
    create type public.chat_report_reason as enum (
      'spam',
      'harassment',
      'fraud',
      'off_platform_payment',
      'inappropriate_content',
      'other'
    );
  end if;

  if not exists (
    select 1 from pg_type t
    join pg_namespace n on n.oid = t.typnamespace
    where t.typname = 'chat_report_status' and n.nspname = 'public'
  ) then
    create type public.chat_report_status as enum (
      'open',
      'reviewed',
      'resolved',
      'dismissed'
    );
  end if;
end
$$;

-- 2. Extend Phase 5 notifications optionally with conversation_id for direct chat links
alter table public.notifications
  add column if not exists conversation_id uuid;

-- 3. Conversations (1:1 linked uniquely to a single work booking)
create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null unique references public.work_bookings(id) on delete cascade,
  work_post_id uuid not null references public.work_posts(id) on delete cascade,
  farmer_id uuid not null references public.profiles(id) on delete cascade,
  labour_id uuid not null references public.profiles(id) on delete cascade,
  last_message_at timestamptz,
  last_message_preview text check (last_message_preview is null or char_length(last_message_preview) <= 160),
  last_sender_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint chk_conversations_distinct_participants check (farmer_id <> labour_id)
);

create index if not exists idx_conversations_farmer_last
  on public.conversations (farmer_id, coalesce(last_message_at, created_at) desc);

create index if not exists idx_conversations_labour_last
  on public.conversations (labour_id, coalesce(last_message_at, created_at) desc);

drop trigger if exists trg_conversations_updated_at on public.conversations;
create trigger trg_conversations_updated_at
  before update on public.conversations
  for each row
  execute function public.set_updated_at();

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'notifications_conversation_id_fkey'
  ) then
    alter table public.notifications
      add constraint notifications_conversation_id_fkey
      foreign key (conversation_id)
      references public.conversations(id)
      on delete cascade;
  end if;
end
$$;

-- 4. Chat messages
create table if not exists public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  body text check (body is null or char_length(trim(body)) between 1 and 2000),
  has_attachments boolean not null default false,
  client_message_id text check (client_message_id is null or char_length(client_message_id) between 6 and 80),
  delivered_at timestamptz not null default timezone('utc', now()),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint chk_chat_messages_content check (body is not null or has_attachments = true)
);

create index if not exists idx_chat_messages_conv_created
  on public.chat_messages (conversation_id, created_at desc, id desc);

create index if not exists idx_chat_messages_sender_created
  on public.chat_messages (sender_id, created_at desc);

create unique index if not exists uq_chat_messages_client_id
  on public.chat_messages (conversation_id, sender_id, client_message_id)
  where client_message_id is not null;

drop trigger if exists trg_chat_messages_updated_at on public.chat_messages;
create trigger trg_chat_messages_updated_at
  before update on public.chat_messages
  for each row
  execute function public.set_updated_at();

-- 5. Chat attachment metadata (stored strictly in private chat-attachments bucket)
create table if not exists public.chat_attachments (
  id uuid primary key default gen_random_uuid(),
  message_id uuid not null references public.chat_messages(id) on delete cascade,
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  uploader_id uuid not null references public.profiles(id) on delete cascade,
  storage_bucket text not null default 'chat-attachments' check (storage_bucket = 'chat-attachments'),
  storage_path text not null unique check (
    storage_path not like '%..%'
    and storage_path ~ '^[0-9a-fA-F-]+/[0-9a-fA-F-]+/.+$'
  ),
  mime_type text not null check (mime_type in ('image/jpeg', 'image/png', 'image/webp')),
  file_size_bytes integer not null check (file_size_bytes > 0 and file_size_bytes <= 5242880),
  original_filename text check (original_filename is null or char_length(original_filename) <= 180),
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_chat_attachments_conv_msg
  on public.chat_attachments (conversation_id, message_id);

-- 6. Read receipt ownership table
create table if not exists public.chat_message_reads (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  last_read_message_id uuid references public.chat_messages(id) on delete set null,
  last_read_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint uq_chat_message_reads_conv_user unique (conversation_id, user_id)
);

create index if not exists idx_chat_message_reads_user
  on public.chat_message_reads (user_id, last_read_at desc);

drop trigger if exists trg_chat_message_reads_updated_at on public.chat_message_reads;
create trigger trg_chat_message_reads_updated_at
  before update on public.chat_message_reads
  for each row
  execute function public.set_updated_at();

-- 7. User blocking & abuse reporting (with admin-only evidence preservation)
create table if not exists public.user_blocks (
  id uuid primary key default gen_random_uuid(),
  blocker_id uuid not null references public.profiles(id) on delete cascade,
  blocked_id uuid not null references public.profiles(id) on delete cascade,
  conversation_id uuid references public.conversations(id) on delete set null,
  reason text check (reason is null or char_length(trim(reason)) <= 500),
  created_at timestamptz not null default timezone('utc', now()),
  constraint uq_user_blocks_pair unique (blocker_id, blocked_id),
  constraint chk_user_blocks_no_self check (blocker_id <> blocked_id)
);

create index if not exists idx_user_blocks_blocked
  on public.user_blocks (blocked_id, blocker_id);

create table if not exists public.chat_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  reported_user_id uuid not null references public.profiles(id) on delete cascade,
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  message_id uuid references public.chat_messages(id) on delete set null,
  reason_code public.chat_report_reason not null,
  details text not null check (char_length(trim(details)) between 10 and 1000),
  evidence_snapshot jsonb not null default '{}'::jsonb,
  status public.chat_report_status not null default 'open',
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  constraint chk_chat_reports_no_self check (reporter_id <> reported_user_id)
);

create unique index if not exists uq_chat_reports_open_dedupe
  on public.chat_reports (
    reporter_id,
    conversation_id,
    coalesce(message_id, '00000000-0000-0000-0000-000000000000'::uuid)
  )
  where status = 'open';

create index if not exists idx_chat_reports_status_created
  on public.chat_reports (status, created_at desc);

-- 8. Helper to validate conversation participant membership cleanly inside RLS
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
      and (c.farmer_id = target_user_id or c.labour_id = target_user_id)
  );
$$;

revoke all on function public.is_conversation_participant(uuid, uuid) from public, anon;
grant execute on function public.is_conversation_participant(uuid, uuid) to authenticated;

-- 9. Strict Row Level Security on all Phase 6 tables
alter table public.conversations enable row level security;
alter table public.conversations force row level security;
revoke all on public.conversations from anon, authenticated;
grant select on public.conversations to authenticated;

drop policy if exists "Conversation participants and admins can view conversations" on public.conversations;
create policy "Conversation participants and admins can view conversations"
  on public.conversations
  for select
  to authenticated
  using (
    auth.uid() = farmer_id
    or auth.uid() = labour_id
    or public.current_user_is_admin()
  );

alter table public.chat_messages enable row level security;
alter table public.chat_messages force row level security;
revoke all on public.chat_messages from anon, authenticated;
grant select on public.chat_messages to authenticated;

drop policy if exists "Participants can view conversation messages" on public.chat_messages;
create policy "Participants can view conversation messages"
  on public.chat_messages
  for select
  to authenticated
  using (
    public.is_conversation_participant(conversation_id, auth.uid())
    or public.current_user_is_admin()
  );

alter table public.chat_attachments enable row level security;
alter table public.chat_attachments force row level security;
revoke all on public.chat_attachments from anon, authenticated;
grant select on public.chat_attachments to authenticated;

drop policy if exists "Participants can view attachment metadata" on public.chat_attachments;
create policy "Participants can view attachment metadata"
  on public.chat_attachments
  for select
  to authenticated
  using (
    public.is_conversation_participant(conversation_id, auth.uid())
    or public.current_user_is_admin()
  );

alter table public.chat_message_reads enable row level security;
alter table public.chat_message_reads force row level security;
revoke all on public.chat_message_reads from anon, authenticated;
grant select, insert, update on public.chat_message_reads to authenticated;

drop policy if exists "Participants can view conversation read receipts" on public.chat_message_reads;
create policy "Participants can view conversation read receipts"
  on public.chat_message_reads
  for select
  to authenticated
  using (
    public.is_conversation_participant(conversation_id, auth.uid())
    or public.current_user_is_admin()
  );

drop policy if exists "Users can insert only their own read receipts" on public.chat_message_reads;
create policy "Users can insert only their own read receipts"
  on public.chat_message_reads
  for insert
  to authenticated
  with check (
    auth.uid() = user_id
    and public.is_conversation_participant(conversation_id, auth.uid())
  );

drop policy if exists "Users can update only their own read receipts" on public.chat_message_reads;
create policy "Users can update only their own read receipts"
  on public.chat_message_reads
  for update
  to authenticated
  using (
    auth.uid() = user_id
    and public.is_conversation_participant(conversation_id, auth.uid())
  )
  with check (
    auth.uid() = user_id
    and public.is_conversation_participant(conversation_id, auth.uid())
  );

alter table public.user_blocks enable row level security;
alter table public.user_blocks force row level security;
revoke all on public.user_blocks from anon, authenticated;
grant select, insert, delete on public.user_blocks to authenticated;

drop policy if exists "Users can view blocks they created" on public.user_blocks;
create policy "Users can view blocks they created"
  on public.user_blocks
  for select
  to authenticated
  using (auth.uid() = blocker_id or public.current_user_is_admin());

drop policy if exists "Users can create own blocks" on public.user_blocks;
create policy "Users can create own blocks"
  on public.user_blocks
  for insert
  to authenticated
  with check (auth.uid() = blocker_id and blocker_id <> blocked_id);

drop policy if exists "Users can remove own blocks" on public.user_blocks;
create policy "Users can remove own blocks"
  on public.user_blocks
  for delete
  to authenticated
  using (auth.uid() = blocker_id or public.current_user_is_admin());

alter table public.chat_reports enable row level security;
alter table public.chat_reports force row level security;
revoke all on public.chat_reports from anon, authenticated;
grant select (id, reporter_id, reported_user_id, conversation_id, message_id, reason_code, status, created_at)
  on public.chat_reports to authenticated;

drop policy if exists "Only admins and reporter (limited columns) can read reports" on public.chat_reports;
create policy "Only admins and reporter (limited columns) can read reports"
  on public.chat_reports
  for select
  to authenticated
  using (auth.uid() = reporter_id or public.current_user_is_admin());

-- 10. Notification helper supporting conversation_id cleanly (never exposing message text)
create or replace function public.emit_chat_notification(
  target_recipient_id uuid,
  target_actor_id uuid,
  target_conversation_id uuid,
  target_booking_id uuid,
  target_post_id uuid,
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
  if target_recipient_id is null or target_recipient_id = target_actor_id then
    return;
  end if;

  insert into public.notifications (
    recipient_id,
    actor_id,
    booking_id,
    work_post_id,
    conversation_id,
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
    target_conversation_id,
    'chat_message',
    left(trim(target_title), 160),
    left(trim(target_body), 500),
    nullif(trim(coalesce(target_dedupe_key, '')), '')
  )
  on conflict (recipient_id, dedupe_key)
  where dedupe_key is not null
  do nothing;
end;
$$;

revoke all on function public.emit_chat_notification(
  uuid, uuid, uuid, uuid, uuid, text, text, text
) from public, anon, authenticated;

-- 11. Core Phase 6 RPCs
create or replace function public.get_or_create_booking_conversation(
  target_booking_id uuid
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
  wb public.work_bookings%rowtype;
  conv public.conversations%rowtype;
begin
  if caller_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  select role, is_active into caller_role, caller_active
  from public.profiles where id = caller_id;

  if not found or not caller_active or caller_role not in ('farmer', 'labour', 'admin') then
    raise exception 'Unauthorized account for chat' using errcode = '42501';
  end if;

  select * into wb
  from public.work_bookings
  where id = target_booking_id
  for update;

  if not found then
    raise exception 'Booking not found' using errcode = 'P0002';
  end if;

  if wb.farmer_id <> caller_id and wb.labour_id <> caller_id and not public.current_user_is_admin() then
    raise exception 'Unauthorized: only booking participants can access this conversation'
      using errcode = '42501';
  end if;

  select * into conv
  from public.conversations
  where booking_id = wb.id;

  if found then
    return conv;
  end if;

  if wb.status not in ('pending_confirmation', 'confirmed', 'in_progress', 'disputed') then
    raise exception 'Conversations can only be started for pending, confirmed, active, or disputed bookings (current: %)', wb.status
      using errcode = '22023';
  end if;

  insert into public.conversations (
    booking_id,
    work_post_id,
    farmer_id,
    labour_id
  )
  values (
    wb.id,
    wb.work_post_id,
    wb.farmer_id,
    wb.labour_id
  )
  on conflict (booking_id) do update
    set updated_at = timezone('utc', now())
  returning * into conv;

  return conv;
end;
$$;

revoke all on function public.get_or_create_booking_conversation(uuid) from public, anon;
grant execute on function public.get_or_create_booking_conversation(uuid) to authenticated;

create or replace function public.get_my_conversations()
returns table (
  id uuid,
  booking_id uuid,
  work_post_id uuid,
  booking_status public.booking_status,
  scheduled_start_date date,
  agreed_wage_type public.work_wage_type,
  agreed_wage_amount numeric,
  worker_count integer,
  post_title text,
  post_category text,
  farmer_id uuid,
  labour_id uuid,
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

  if not found or not caller_active or caller_role not in ('farmer', 'labour', 'admin') then
    raise exception 'Unauthorized account for chat' using errcode = '42501';
  end if;

  return query
  select
    c.id,
    c.booking_id,
    c.work_post_id,
    wb.status as booking_status,
    wb.scheduled_start_date,
    wb.agreed_wage_type,
    wb.agreed_wage_amount,
    wb.worker_count,
    wp.title as post_title,
    wp.work_category as post_category,
    c.farmer_id,
    c.labour_id,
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
    (wb.status in ('completed', 'cancelled')) as is_read_only,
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
  join public.work_bookings wb on wb.id = c.booking_id
  join public.work_posts wp on wp.id = c.work_post_id
  join public.profiles cp on cp.id = case
    when c.farmer_id = caller_id then c.labour_id
    else c.farmer_id
  end
  left join public.chat_message_reads my_read
    on my_read.conversation_id = c.id
   and my_read.user_id = caller_id
  where c.farmer_id = caller_id
     or c.labour_id = caller_id
     or public.current_user_is_admin()
  order by coalesce(c.last_message_at, c.created_at) desc;
end;
$$;

revoke all on function public.get_my_conversations() from public, anon;
grant execute on function public.get_my_conversations() to authenticated;

create or replace function public.get_conversation_detail(
  target_conversation_id uuid
)
returns table (
  id uuid,
  booking_id uuid,
  work_post_id uuid,
  booking_status public.booking_status,
  scheduled_start_date date,
  agreed_wage_type public.work_wage_type,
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

  if conv.farmer_id <> caller_id and conv.labour_id <> caller_id and not is_admin then
    raise exception 'Unauthorized: conversation access restricted to participants'
      using errcode = '42501';
  end if;

  return query
  select
    conv.id,
    conv.booking_id,
    conv.work_post_id,
    wb.status as booking_status,
    wb.scheduled_start_date,
    wb.agreed_wage_type,
    wb.agreed_wage_amount,
    wb.worker_count,
    coalesce(wb.agreed_duration_value, wp.expected_duration_value) as agreed_duration_value,
    coalesce(wb.agreed_duration_unit, wp.expected_duration_unit) as agreed_duration_unit,
    wp.title as post_title,
    wp.work_category as post_category,
    wp.district as post_district,
    wp.taluk as post_taluk,
    wp.village as post_village,
    conv.farmer_id,
    conv.labour_id,
    cp.id as counterpart_id,
    cp.full_name as counterpart_name,
    cp.role as counterpart_role,
    cp.role_verified as counterpart_verified,
    cp.district as counterpart_district,
    cp.taluk as counterpart_taluk,
    my_read.last_read_at as my_last_read_at,
    cp_read.last_read_at as counterpart_last_read_at,
    (wb.status in ('completed', 'cancelled')) as is_read_only,
    exists (
      select 1 from public.user_blocks ub
      where ub.blocker_id = caller_id and ub.blocked_id = cp.id
    ) as blocked_by_me,
    exists (
      select 1 from public.user_blocks ub
      where ub.blocker_id = cp.id and ub.blocked_id = caller_id
    ) as blocked_by_counterpart,
    conv.created_at
  from public.work_bookings wb
  join public.work_posts wp on wp.id = conv.work_post_id
  join public.profiles cp on cp.id = case
    when conv.farmer_id = caller_id then conv.labour_id
    else conv.farmer_id
  end
  left join public.chat_message_reads my_read
    on my_read.conversation_id = conv.id
   and my_read.user_id = caller_id
  left join public.chat_message_reads cp_read
    on cp_read.conversation_id = conv.id
   and cp_read.user_id = cp.id
  where wb.id = conv.booking_id;
end;
$$;

revoke all on function public.get_conversation_detail(uuid) from public, anon;
grant execute on function public.get_conversation_detail(uuid) to authenticated;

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

  if conv.farmer_id <> caller_id and conv.labour_id <> caller_id and not is_admin then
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

revoke all on function public.get_conversation_messages(uuid, timestamptz, integer) from public, anon;
grant execute on function public.get_conversation_messages(uuid, timestamptz, integer) to authenticated;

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
  wp_title text;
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
  recipient_id uuid;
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

  select * into conv
  from public.conversations
  where id = target_conversation_id
  for update;

  if not found then
    raise exception 'Conversation not found' using errcode = 'P0002';
  end if;

  if conv.farmer_id <> caller_id and conv.labour_id <> caller_id then
    raise exception 'Unauthorized: only conversation participants can send messages'
      using errcode = '42501';
  end if;

  -- Idempotent duplicate protection via client_message_id
  if clean_client_id is not null then
    select * into existing_msg
    from public.chat_messages
    where conversation_id = conv.id
      and sender_id = caller_id
      and client_message_id = clean_client_id;
    if found then
      return existing_msg;
    end if;
  end if;

  select * into wb from public.work_bookings where id = conv.booking_id;
  if wb.status in ('completed', 'cancelled') then
    raise exception 'Conversation is read-only because booking is %', wb.status
      using errcode = '22023';
  end if;

  if exists (
    select 1 from public.user_blocks ub
    where (ub.blocker_id = conv.farmer_id and ub.blocked_id = conv.labour_id)
       or (ub.blocker_id = conv.labour_id and ub.blocked_id = conv.farmer_id)
  ) then
    raise exception 'Messaging is blocked between conversation participants'
      using errcode = '42501';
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

  -- Rate limiting (max 5 msgs/10s and 15 msgs/60s per sender)
  select count(*) into recent_10s
  from public.chat_messages
  where sender_id = caller_id
    and created_at >= timezone('utc', now()) - interval '10 seconds';

  select count(*) into recent_60s
  from public.chat_messages
  where sender_id = caller_id
    and created_at >= timezone('utc', now()) - interval '60 seconds';

  if recent_10s >= 5 or recent_60s >= 15 then
    raise exception 'Rate limit exceeded: please wait before sending more messages'
      using errcode = '42901';
  end if;

  insert into public.chat_messages (
    conversation_id,
    sender_id,
    body,
    has_attachments,
    client_message_id
  )
  values (
    conv.id,
    caller_id,
    clean_body,
    att_count > 0,
    clean_client_id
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
        message_id,
        conversation_id,
        uploader_id,
        storage_path,
        mime_type,
        file_size_bytes,
        original_filename
      )
      values (
        created_msg.id,
        conv.id,
        caller_id,
        att_path,
        att_mime,
        att_size,
        left(att_name, 180)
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

  -- Mark sender's own message read immediately
  insert into public.chat_message_reads (
    conversation_id,
    user_id,
    last_read_message_id,
    last_read_at
  )
  values (
    conv.id,
    caller_id,
    created_msg.id,
    created_msg.created_at
  )
  on conflict (conversation_id, user_id) do update
    set
      last_read_message_id = excluded.last_read_message_id,
      last_read_at = greatest(public.chat_message_reads.last_read_at, excluded.last_read_at);

  recipient_id := case
    when conv.farmer_id = caller_id then conv.labour_id
    else conv.farmer_id
  end;

  select title into wp_title from public.work_posts where id = conv.work_post_id;

  -- Emit privacy-safe deduped notification to recipient ONLY (never raw message body, never sender)
  perform public.emit_chat_notification(
    recipient_id,
    caller_id,
    conv.id,
    conv.booking_id,
    conv.work_post_id,
    'New message on booking',
    format('%s sent a message regarding "%s".', coalesce(caller_name, 'Participant'), coalesce(wp_title, 'work booking')),
    format('chat:%s:bucket:%s', conv.id, floor(extract(epoch from timezone('utc', now())) / 60)::bigint)
  );

  return created_msg;
end;
$$;

revoke all on function public.send_chat_message(uuid, text, jsonb, text) from public, anon;
grant execute on function public.send_chat_message(uuid, text, jsonb, text) to authenticated;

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

  if conv.farmer_id <> caller_id and conv.labour_id <> caller_id then
    raise exception 'Unauthorized: read receipts restricted to conversation participants'
      using errcode = '42501';
  end if;

  if target_message_id is not null then
    select id, created_at into resolved_msg_id, resolved_read_ts
    from public.chat_messages
    where id = target_message_id
      and conversation_id = target_conversation_id;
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
    conversation_id,
    user_id,
    last_read_message_id,
    last_read_at
  )
  values (
    target_conversation_id,
    caller_id,
    resolved_msg_id,
    resolved_read_ts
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

revoke all on function public.mark_conversation_read(uuid, uuid) from public, anon;
grant execute on function public.mark_conversation_read(uuid, uuid) to authenticated;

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

  if conv.farmer_id <> caller_id and conv.labour_id <> caller_id then
    raise exception 'Unauthorized: only participants can block in this conversation'
      using errcode = '42501';
  end if;

  counterpart_id := case
    when conv.farmer_id = caller_id then conv.labour_id
    else conv.farmer_id
  end;

  insert into public.user_blocks (
    blocker_id,
    blocked_id,
    conversation_id,
    reason
  )
  values (
    caller_id,
    counterpart_id,
    conv.id,
    left(clean_reason, 500)
  )
  on conflict (blocker_id, blocked_id) do update
    set
      conversation_id = excluded.conversation_id,
      reason = coalesce(excluded.reason, public.user_blocks.reason)
  returning * into block_rec;

  return block_rec;
end;
$$;

revoke all on function public.block_chat_user(uuid, text) from public, anon;
grant execute on function public.block_chat_user(uuid, text) to authenticated;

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

  if conv.farmer_id <> caller_id and conv.labour_id <> caller_id then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;

  counterpart_id := case
    when conv.farmer_id = caller_id then conv.labour_id
    else conv.farmer_id
  end;

  delete from public.user_blocks
  where blocker_id = caller_id
    and blocked_id = counterpart_id;

  get diagnostics deleted_rows = row_count;
  return deleted_rows > 0;
end;
$$;

revoke all on function public.unblock_chat_user(uuid) from public, anon;
grant execute on function public.unblock_chat_user(uuid) to authenticated;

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

  if conv.farmer_id <> caller_id and conv.labour_id <> caller_id then
    raise exception 'Unauthorized: only participants can report content in this conversation'
      using errcode = '42501';
  end if;

  if char_length(clean_details) < 10 or char_length(clean_details) > 1000 then
    raise exception 'Report details must be between 10 and 1000 characters'
      using errcode = '22023';
  end if;

  reported_id := case
    when conv.farmer_id = caller_id then conv.labour_id
    else conv.farmer_id
  end;

  if target_message_id is not null then
    select * into msg_rec
    from public.chat_messages
    where id = target_message_id
      and conversation_id = target_conversation_id;

    if not found then
      raise exception 'Reported message does not belong to this conversation'
        using errcode = '22023';
    end if;

    evidence := jsonb_build_object(
      'booking_id', conv.booking_id,
      'conversation_id', conv.id,
      'message_id', msg_rec.id,
      'message_sender_id', msg_rec.sender_id,
      'message_body', msg_rec.body,
      'message_created_at', msg_rec.created_at,
      'captured_at', timezone('utc', now())
    );
  else
    evidence := jsonb_build_object(
      'booking_id', conv.booking_id,
      'conversation_id', conv.id,
      'last_message_at', conv.last_message_at,
      'captured_at', timezone('utc', now())
    );
  end if;

  insert into public.chat_reports (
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
  returning * into created_report;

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

-- 12. Private chat-attachments Storage bucket & strict participant-scoped RLS
do $$
begin
  if exists (
    select 1 from information_schema.tables
    where table_schema = 'storage' and table_name = 'buckets'
  ) then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values (
      'chat-attachments',
      'chat-attachments',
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
            join public.work_bookings wb on wb.id = c.booking_id
            where c.id::text = (storage.foldername(name))[1]
              and (c.farmer_id = auth.uid() or c.labour_id = auth.uid())
              and wb.status in ('pending_confirmation', 'confirmed', 'in_progress', 'disputed')
              and not exists (
                select 1 from public.user_blocks ub
                where (ub.blocker_id = c.farmer_id and ub.blocked_id = c.labour_id)
                   or (ub.blocker_id = c.labour_id and ub.blocked_id = c.farmer_id)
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
                  and (c.farmer_id = auth.uid() or c.labour_id = auth.uid())
              )
            )
          )
        )
    $pol$;
  end if;
end
$$;

-- 13. Register Phase 6 tables with Supabase Realtime when available
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    begin
      alter publication supabase_realtime add table public.conversations;
    exception when duplicate_object then
      null;
    end;
    begin
      alter publication supabase_realtime add table public.chat_messages;
    exception when duplicate_object then
      null;
    end;
    begin
      alter publication supabase_realtime add table public.chat_message_reads;
    exception when duplicate_object then
      null;
    end;
  end if;
end
$$;

commit;
