# Agro Setu — Manual End-to-End Verification Guide

Execute these scenarios in order against a **staging environment backed by a live Supabase project** with migrations `20261229000001` through `20261229000009` applied. Verify both **English** (`?lang=en`) and **Kannada** (`?lang=kn`) UI states as you go.

> [!NOTE]
> Open **4 distinct browser profiles/incognito windows** (`Farmer`, `Labourer`, `Vehicle Owner`, `Admin`) plus an unauthenticated window (`Anon`) to verify real cross-user boundaries and Realtime updates.

---

## Pre-Test Setup
1. Provision 3 standard accounts via `/register` (`Farmer`, `Labourer`, `Vehicle Owner`) and verify an initial `Admin` account promoted out-of-band via Supabase SQL Editor.
2. Confirm `/admin` redirects unauthenticated users to `/login?next=%2Fadmin` and redirects logged-in `Farmer` / `Labourer` / `Vehicle Owner` users to `/unauthorized`.

---

## Scenario 1: Farmer Registration & Profile Setup
1. Register on `/register` selecting role **Farmer** (`farmer`), enter Name, Email/Phone, Password, District, and Language (`en` or `kn`).
2. Confirm email verification / OTP flow logs in and lands on `/dashboard/farmer`.
3. Open `/profile`:
   - Upload a valid JPEG/PNG profile photo (`< 2 MB`) -> confirm preview renders via signed URL without throwing a public bucket URL.
   - Verify attempting to upload a renamed non-image file (`test.jpg` with text bytes) is rejected (`400`).
   - Open MapLibre Location Picker, pick a Karnataka village location, leave **Share Exact Location** unchecked (`false`), and save.
   - Open the **Role Details** tab, fill crops/farm requirements, and save.
   - Open the **Account** tab and submit a verification request with optional private document (`< 5 MB`); verify the badge **still says Unverified** until Admin approves.

---

## Scenario 2: Labourer Registration & Profile Setup
1. Register on `/register` selecting role **Labour** (`labour`) in a nearby village (`< 15 km` from Farmer's location) and confirm redirect to `/dashboard/labour`.
2. On `/profile`:
   - Set **Share Exact Location = false** (privacy default) and pick coordinates ~5–10 km from Farmer.
   - Switch to **Role Details**, select work categories/skills (e.g., harvesting, planting), availability (`available`), expected wage, and save.
   - Switch language toggle to **ಕನ್ನಡ (kn)** and confirm labels persist after reload.

---

## Scenario 3: Vehicle Owner Registration, Listing & Private Documents
1. Register on `/register` selecting role **Vehicle Owner** (`vehicle_owner`) and confirm redirect to `/dashboard/vehicle-owner`.
2. Complete `/profile` common location & Vehicle Owner business details.
3. Navigate to `/owner/vehicles/new`:
   - Create an active **Tractor** listing with rental pricing (`per_hour` / `per_day`), MapLibre service radius (`25 km`), and photos (`vehicle-photos`).
   - Upload a private **Registration Certificate (RC)** PDF/image via the private document uploader (`vehicle-documents`).
   - Confirm listing shows **RC Unverified** (`registration_verified = false`) prior to admin review.

---

## Scenario 4: Discovery, Work Posting & Application Flow
1. **Farmer Discovers Nearby Labour:**
   - In Farmer window, open `/discover/labour`.
   - Confirm default search centers near Farmer's profile, displays Labourer from Scenario 2 sorted by approximate distance, and hides Labourer's exact coordinates (`share_exact_location = false`).
   - Open **Search Location Dialog**, change center to another District/Taluk/Map point, and adjust radius (`5 km` / `50 km`); verify results update dynamically.
2. **Farmer Posts Work & Labour Discovers/Applies:**
   - Open `/farmer/work/new`, create a **Published** work post with `required_workers = 1` and daily wage.
   - In Labour window, open `/discover/work`, filter by distance/category/wage type, open `/work/[id]`, and submit an application.
   - Re-submit on the same post -> confirm **duplicate application is rejected** (`409` / friendly message).
   - Verify a second Labourer (`Anon` or Farmer) cannot read applicant lists on `/farmer/work/[id]/applications`.

---

## Scenario 5: Application Acceptance, Booking Lifecycle & Smart Chat
1. **Farmer Accepts Application -> Creates Booking:**
   - In Farmer window (`/farmer/work/[id]/applications`), click **Accept** -> verify `work_bookings` booking starts in `pending_confirmation`, notifications appear for both users (deduped), and post status reflects filled capacity (`accepted_workers_count = 1`).
2. **Mutual Confirmation & Chat Messaging:**
   - Open `/bookings/[id]` in both Farmer and Labour windows; confirm booking (`pending_confirmation` -> `confirmed`).
   - Open `/chat` -> enter the booking-linked conversation `/chat/[id]`.
   - Verify duplicate conversation creation for the same booking reuses the existing conversation.
   - Send text message from Farmer -> verify Labour receives message **immediately via Realtime** and read receipt updates when opened.
   - Upload a chat image attachment (`< 5 MB`); confirm signed URL loads for participants and returns permission error for Vehicle Owner (unrelated user).
   - Send 6 messages within 10 seconds -> confirm **rate limiting (`429`)** triggers cleanly without crashing chat composer.
3. **Read-Only Transition Check:**
   - Progress booking (`confirmed` -> `in_progress` -> `completed` or raise `disputed` for Scenario 10).
   - Verify **Completed / Cancelled** bookings keep chat readable while rejecting new message sends (`read-only`).

---

## Scenario 6: Farmer Vehicle Discovery & Rental Request
1. In Farmer window, open `/farmer/vehicles`.
2. Filter by **Tractor**, adjust radius / custom village, and verify approximate location marker displays without exposing private registration docs or exact home pin.
3. Open `/vehicles/[id]` and submit a rental request for `Start +1 day` to `Start +1 day + 4 hours`.
4. Confirm notification arrives on Vehicle Owner window cleanly without duplicate rows.

---

## Scenario 7: Vehicle Owner Manages Rental Requests & Overlap Prevention
1. Open `/owner/vehicle-bookings` in Vehicle Owner window.
2. **Accept** and **Confirm** Farmer's rental request (`pending` -> `accepted` -> `confirmed`).
3. Submit a **second overlapping rental request** on the same tractor during the confirmed time window -> verify database (`excl_vehicle_bookings_no_overlap` / `FOR UPDATE`) rejects the overlap cleanly with a conflict error (`409`).
4. Verify booking-linked chat opens cleanly via `/vehicle-bookings/[id]` and allows Farmer <-> Vehicle Owner Realtime messages without mixing into `work_bookings`.

---

## Scenario 8: Safety Reporting, Blocking & Booking Dispute
1. In Chat window (`/chat/[id]`), Farmer clicks **Report** on an abusive/suspicious message (`reason = off_platform_payment` + details).
2. Confirm `chat_reports` stores `evidence_snapshot` privately, and verify **neither Farmer nor Labourer can read `evidence_snapshot`** directly.
3. Test **Block User**: block participant and verify new messages and attachment uploads fail (`403` / blocked banner).
4. On an eligible confirmed/in-progress booking (`/bookings/[id]` or `/vehicle-bookings/[id]`), raise a **Dispute** (`status = disputed`) with dispute reason.

---

## Scenario 9: Admin User Verification & Vehicle Document Moderation
1. Sign in to **Admin** window; verify automatic redirect lands on `/admin` showing real DB counts matching Scenarios 1–8.
2. Open `/admin/verifications`:
   - Filter to `pending`, open Scenario 1 Farmer's request, click short-lived signed document preview -> confirm URL opens and expires after 300s.
   - Test **Request More Info** without a reason -> blocked by validation; add reason -> transitions to `needs_info` + sends notification.
   - Re-submit or **Approve** -> verify Farmer's `/profile` now shows **Verified**.
3. Open `/admin/vehicles`:
   - Click **View Private Document (Audited 5m URL)** on Scenario 3's RC document -> verify preview URL works AND check `/admin/audit-logs` immediately shows a **`vehicle_doc_viewed`** entry.
   - Click **Approve Document** -> verify Vehicle listing updates to **`RC Verified`**.

---

## Scenario 10: Admin Reports, Disputes, Fraud Scan & Immutable Audit Logs
1. **Chat Reports (`/admin/reports`):**
   - Open Scenario 8 report; confirm original `evidence_snapshot` JSON is displayed with immutability notice.
   - Enter moderation notes, optionally test **Suspend Reported User** or **Resolve Report** (`resolved`), and verify audit entry recorded. Verify in `/admin/users` that suspended user cannot access protected routes until **Restored** (`is_active = true`), and that Admin cannot self-suspend.
2. **Booking Disputes (`/admin/disputes`):**
   - Confirm separate **Work Booking** and **Vehicle Rental** dispute sections list Scenario 8 disputed items.
   - Resolve via **Resolve as Completed** (`resolve_complete`) or **Resolve as Cancelled** (`resolve_cancel`) with required reason -> verify Farmer & Counterpart immediately see resolved status.
3. **Fraud Signals (`/admin/fraud-alerts`):**
   - Trigger test conditions (e.g., 3 cancellations / repeated failed verifications / duplicate RC) and click **Run Rule Scan Now**.
   - Confirm signals appear without auto-banning accounts; re-run scan -> verify **no duplicate open alerts** are created (`uq_fraud_alerts_active_fingerprint`).
   - Test **Dismiss False Positive** with explanation notes.
4. **Immutable Audit Logs (`/admin/audit-logs`):**
   - Confirm every action above appears with admin identity, action type, entity, decision, reason, and timestamp.
   - Attempt `UPDATE public.admin_audit_logs ...` and `DELETE FROM public.admin_audit_logs ...` in SQL Editor as an authenticated session -> verify `trg_prevent_admin_audit_mutation` rejects both with error `42501`.
