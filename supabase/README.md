# Supabase Database & Auth Setup

## 1. Environment Variables

Copy `.env.example` to `.env` at the project root and populate:

```env
PUBLIC_SUPABASE_URL=https://<your-project-ref>.supabase.co
PUBLIC_SUPABASE_ANON_KEY=<your-supabase-anon-key>
```

Never place `SUPABASE_SERVICE_ROLE_KEY` in `PUBLIC_*` variables or client-side code.

## 2. Apply Migrations

Apply all migrations in `supabase/migrations/` in order:
1. [20261229000001_phase1_auth_profiles.sql](./migrations/20261229000001_phase1_auth_profiles.sql) — `public.user_role`, `public.profiles`, auth triggers, and Phase 1 RLS.
2. [20261229000002_phase2_profiles_and_roles.sql](./migrations/20261229000002_phase2_profiles_and_roles.sql) — `public.profiles` location/state extensions, `farmer_profiles`, `labour_profiles`, `vehicle_owner_profiles`, privacy-safe location accessor, and private `profile-photos` Storage bucket policies.
3. [20261229000003_phase3_location_discovery.sql](./migrations/20261229000003_phase3_location_discovery.sql) — PostGIS `geography(Point, 4326)` + GiST spatial index (with indexed bounding-box + Haversine fallback) and privacy-preserving `public.search_nearby_labour()` RPC restricted to authenticated farmers/admins.
4. [20261229000004_phase4_work_posts_and_applications.sql](./migrations/20261229000004_phase4_work_posts_and_applications.sql) — `work_posts`, `work_applications`, `work_bookings`, status transition triggers, atomic capacity-locked RPCs (`apply_for_work_post`, `withdraw_work_application`, `decide_work_application`, `create_booking_from_application`, `search_nearby_work_posts`, `get_work_post_detail`), strict RLS, and private `work-images` Storage bucket policies.
5. [20261229000005_phase5_booking_enums.sql](./migrations/20261229000005_phase5_booking_enums.sql) — Extends `public.booking_status` with `pending_confirmation` and `disputed`.
6. [20261229000006_phase5_bookings_and_notifications.sql](./migrations/20261229000006_phase5_bookings_and_notifications.sql) — Extends `work_bookings` with worker count, duration, terms snapshot, confirmation/start/completion/cancellation/dispute timestamps & `status_version`; adds `booking_events` audit log and deduplicated `notifications` table (`uq_notifications_recipient_dedupe`); adds `transition_booking_status`, `get_my_bookings`, `get_booking_detail`, `mark_notification_read`, strict participant-only RLS, and `supabase_realtime` registration.
7. [20261229000007_phase6_chat_and_messaging.sql](./migrations/20261229000007_phase6_chat_and_messaging.sql) — Adds booking-linked 1:1 `conversations`, `chat_messages`, `chat_attachments`, `chat_message_reads`, `user_blocks`, and `chat_reports` (with admin-only `evidence_snapshot`), server-side rate limiting & idempotent `client_message_id`, strict `FORCE ROW LEVEL SECURITY`, private `chat-attachments` Storage bucket policies, and `supabase_realtime` registration.
8. [20261229000008_phase7_vehicles_and_rentals.sql](./migrations/20261229000008_phase7_vehicles_and_rentals.sql) — Adds `vehicles`, `vehicle_private_documents`, `vehicle_bookings`, and `vehicle_booking_events` with overlap exclusion/locking, spatial `search_nearby_vehicles()`, owner-only private document RLS (`vehicle-documents`), `vehicle-photos` signed URLs, and polymorphic vehicle chat integration.
9. [20261229000009_phase8_admin_moderation_fraud_audit.sql](./migrations/20261229000009_phase8_admin_moderation_fraud_audit.sql) — Adds append-only `admin_audit_logs`, `verification_requests`, `fraud_alerts`, private `verification-documents` storage bucket policies, immutable `chat_reports.evidence_snapshot` protection, audited vehicle document review RPCs, rule-based fraud scanner, dispute resolution audit wrapper, and strict `current_user_is_admin()` RPC/RLS enforcement.

Via Supabase CLI:
```bash
npx supabase link --project-ref <your-project-ref>
npx supabase db push
```
Or run the `.sql` files sequentially inside the **Supabase Dashboard SQL Editor**.

## 3. Supabase Auth & Storage Settings

- In **Authentication -> URL Configuration**:
  - Set **Site URL** (e.g., `http://localhost:4321` for local dev).
  - Add Redirect URLs: `http://localhost:4321/auth/callback` and `http://localhost:4321/auth/reset-password`.
- For phone OTP authentication, configure an SMS provider under **Authentication -> Providers -> Phone**.
- Profile photos (`profile-photos` bucket, `2 MB` max), work post images (`work-images` bucket, `5 MB` max), booking chat attachments (`chat-attachments` bucket, `5 MB` max), vehicle photos (`vehicle-photos` bucket, `5 MB` max), and private registration documents (`vehicle-documents` bucket, `5 MB` max, owner/admin only) are stored privately and scoped via `storage.objects` RLS.
