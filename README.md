# Agro Setu

Agricultural services, geospatial discovery, and booking platform built on a fixed modern web stack.

## Fixed Technology Stack

- **Framework:** [Astro JS](https://astro.build/) (`@astrojs/node` SSR) + **TypeScript** (`astro/tsconfigs/strict`)
- **UI & Styling:** React + [shadcn/ui](https://ui.shadcn.com/) (`new-york`) + [Tailwind CSS v4](https://tailwindcss.com/)
- **Backend & Database:** [Supabase](https://supabase.com/) (`@supabase/supabase-js`, `@supabase/ssr`, PostgreSQL, Storage)
- **Maps:** [MapLibre GL JS](https://maplibre.org/)
- **Testing:** [Vitest](https://vitest.dev/) + Testing Library + Astro Container API

## Implemented Phases

### Phase 1: Authentication & Role-Based Access Control
- **Roles:** Farmer (`farmer`), Labour (`labour`), and Vehicle Owner (`vehicle_owner`) enforced via PostgreSQL `public.user_role` enum, triggers, column-level `GRANT` restrictions, and RLS policies.
- **Auth Methods:** Email + password signup/login, Mobile Phone + OTP signup/login, password reset (`/forgot-password`, `/auth/callback`, `/auth/reset-password`), and logout with `@supabase/ssr` cookie persistence.

### Phase 2: User Profile System
- **Common & Role Profiles:** `profiles` extensions (`state`, `latitude`, `longitude`, `share_exact_location`, `service_radius_km`), `farmer_profiles`, `labour_profiles`, `vehicle_owner_profiles`, completion indicator, MapLibre location picker, and private `profile-photos` Storage bucket.

### Phase 3: Location Discovery System
- **Nearby Labour Discovery (`/discover/labour`):** PostGIS `geography(Point, 4326)` + GiST spatial index (with indexed bounding-box + Haversine fallback), custom State/District/Taluk/Village/Map center selection, preset & custom radii, filters, and approximate quantized coordinates.

### Phase 4: Work Posting & Labour Application System
- **Farmer Work Management (`/farmer/work`, `/farmer/work/new`, `/farmer/work/[id]/edit`, `/farmer/work/[id]/applications`):** Create/edit/close work posts with worker capacity, daily/hourly/fixed wages, food/accommodation details, private `work-images` uploads, status lifecycle (`draft`, `published`, `paused`, `filled`, `in_progress`, `completed`, `cancelled`, `expired`), applicant review, atomic accept/reject/cancel decisions, and booking creation (`work_bookings`).
- **Labour Work Discovery & Applications (`/discover/work`, `/work/[id]`, `/labour/applications`):** Spatial work post discovery with MapLibre GL JS & wage/category filters, duplicate-protected applications (`pending`, `accepted`, `rejected`, `withdrawn`), and permitted application withdrawal.

### Phase 5: Booking System
- **Farmer & Labourer Booking Dashboards (`/farmer/bookings`, `/labour/bookings`, `/bookings/[id]`):** Auto-creation on application acceptance into `pending_confirmation`, mutual booking confirmation, decline/cancel with mandatory reason, starting/completing/disputing work (`pending_confirmation`, `confirmed`, `in_progress`, `completed`, `cancelled`, `disputed`), Upcoming/Active/Completed/Cancelled filters, counterpart public profile & privacy-gated contact/coordinates, confirmation dialogs, and EN/KN support.
- **Database Concurrency, Audit & Notifications:** Lock-ordered transactional RPC (`transition_booking_status`), `booking_events` audit timeline, deduplicated persistent `notifications` (`uq_notifications_recipient_dedupe`), strict `FORCE ROW LEVEL SECURITY` participant-only policies, and Supabase Realtime updates.

### Phase 6: Smart Chat & Messaging System
- **Booking-Linked 1:1 Conversations (`/chat`, `/chat/[id]`):** Strictly linked to `work_bookings` with unique constraint preventing duplicate conversations per booking; active/upcoming bookings allow messaging while completed/cancelled bookings stay read-only.
- **Realtime, Attachments & Safety:** Paginated history, Supabase Realtime updates for messages/read-receipts/booking changes, optimistic sending with safe rollback on failure, private `chat-attachments` Storage bucket with magic-byte checks and participant-only signed URLs, per-sender DB & API rate limiting, user blocking, admin-only moderation `evidence_snapshot` reporting, and deduped message-content-free notifications.

### Phase 7: Vehicle Marketplace & Rental Booking System
- **Vehicle Owner Fleet & Rentals (`/owner/vehicles`, `/owner/vehicles/new`, `/owner/vehicles/[id]/edit`, `/owner/vehicle-bookings`):** Create/edit/pause/reactivate/delete listings across 7 machinery categories, MapLibre operating radius & pricing, signed private `vehicle-photos`, owner/admin-only private registration documents (`vehicle-documents`, `vehicle_private_documents`), and rental request acceptance/rejection/lifecycle controls.
- **Farmer Vehicle Discovery & Bookings (`/farmer/vehicles`, `/vehicles/[id]`, `/farmer/vehicle-bookings`, `/vehicle-bookings/[id]`):** Spatial vehicle search with custom Village/Taluk/District/State/Map selection, category & pricing unit filters, approximate location masking, non-overlapping rental requests (`vehicle_bookings` + `excl_vehicle_bookings_no_overlap` & `vehicles FOR UPDATE`), deduped rental notifications, and polymorphic vehicle booking chat integration.

### Phase 8: Admin Dashboard, Verification, Moderation & Fraud Protection
- **Protected Admin Console (`/admin`, `/admin/users`, `/admin/verifications`, `/admin/vehicles`, `/admin/reports`, `/admin/disputes`, `/admin/fraud-alerts`, `/admin/audit-logs`):** Real PostgreSQL oversight KPIs, user moderation (with self-protection & masked phone numbers), multi-role verification workflows (`verification_requests`, private `verification-documents` storage), audited short-lived signed URLs for vehicle documents (`vehicle-documents`), immutable chat report evidence inspection, booking dispute resolution reusing existing Phase 5/7 `resolve_complete` and `resolve_cancel` RPCs, explainable rule-based fraud signals with false-positive dismissal, and append-only trigger-locked `admin_audit_logs`.

## Getting Started

1. Copy `.env.example` to `.env` and populate your Supabase credentials:
   ```bash
   cp .env.example .env
   ```
2. Apply database migrations in `supabase/migrations/` in chronological order (see [supabase/README.md](supabase/README.md)).
3. Install dependencies and verify:
   ```bash
   npm install
   npm run typecheck
   npm run build
   npm test
   ```
