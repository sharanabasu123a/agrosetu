// @vitest-environment node
import { describe, expect, it } from "vitest";
import phase1Sql from "../../supabase/migrations/20261229000001_phase1_auth_profiles.sql?raw";
import phase2Sql from "../../supabase/migrations/20261229000002_phase2_profiles_and_roles.sql?raw";
import phase3Sql from "../../supabase/migrations/20261229000003_phase3_location_discovery.sql?raw";
import phase4Sql from "../../supabase/migrations/20261229000004_phase4_work_posts_and_applications.sql?raw";
import phase5EnumSql from "../../supabase/migrations/20261229000005_phase5_booking_enums.sql?raw";
import phase5Sql from "../../supabase/migrations/20261229000006_phase5_bookings_and_notifications.sql?raw";
import phase6Sql from "../../supabase/migrations/20261229000007_phase6_chat_and_messaging.sql?raw";
import phase7Sql from "../../supabase/migrations/20261229000008_phase7_vehicles_and_rentals.sql?raw";
import phase8Sql from "../../supabase/migrations/20261229000009_phase8_admin_moderation_fraud_audit.sql?raw";

describe("PostgreSQL RLS & migration security invariants", () => {
  it("enforces RLS and blocks self-role escalation on public.profiles", () => {
    expect(phase1Sql).toMatch(/alter table public\.profiles enable row level security/i);
    expect(phase1Sql).toMatch(/alter table public\.profiles force row level security/i);
    expect(phase1Sql).toMatch(/if new\.role is distinct from old\.role then/i);
    expect(phase1Sql).toMatch(/if new\.role_verified is distinct from old\.role_verified then/i);

    expect(phase2Sql).toMatch(/revoke update on public\.profiles from authenticated/i);
    expect(phase2Sql).not.toMatch(/grant update\s*\([^)]*\brole\b/i);
    expect(phase2Sql).not.toMatch(/grant update\s*\([^)]*\brole_verified\b/i);
  });

  it("enforces role-matched RLS policies on farmer_profiles, labour_profiles, and vehicle_owner_profiles", () => {
    for (const [table, role] of [
      ["farmer_profiles", "farmer"],
      ["labour_profiles", "labour"],
      ["vehicle_owner_profiles", "vehicle_owner"],
    ] as const) {
      expect(phase2Sql).toContain(
        `alter table public.${table} enable row level security;`
      );
      expect(phase2Sql).toContain(
        `alter table public.${table} force row level security;`
      );
      expect(phase2Sql).toContain(`p.role = '${role}'`);
    }
  });

  it("protects private coordinates via share_exact_location and configures private profile-photos storage RLS", () => {
    expect(phase2Sql).toMatch(/create or replace function public\.get_safe_profile_location/i);
    expect(phase2Sql).toContain("p.share_exact_location = true");
    expect(phase2Sql).toContain("insert into storage.buckets");
    expect(phase2Sql).toContain("'profile-photos'");
    expect(phase2Sql).toContain("(storage.foldername(name))[1] = auth.uid()::text");
  });

  it("configures indexed PostGIS/spatial labour discovery RPC with farmer RBAC and masked approximate location output", () => {
    expect(phase3Sql).toContain("idx_profiles_discoverable_labour");
    expect(phase3Sql).toContain("create extension if not exists postgis");
    expect(phase3Sql).toContain("using gist (location_geog)");
    expect(phase3Sql).toContain("st_dwithin(p.location_geog, search_point, clamped_radius_m)");
    expect(phase3Sql).toContain("caller.role in ('farmer', 'admin')");
    expect(phase3Sql).toContain("lp.availability_status <> 'unavailable'");
    expect(phase3Sql).toContain("approx_latitude");
    expect(phase3Sql).toContain("approx_longitude");
    expect(phase3Sql).toContain("approx_distance_km");
    expect(phase3Sql).toContain("from public, anon;");
    expect(phase3Sql).not.toMatch(/returns table\s*\([^)]*\b(email|phone)\b/i);
  });

  it("enforces Phase 4 work post capacity, duplicate prevention, atomic locks, and privacy RLS", () => {
    for (const table of ["work_posts", "work_applications", "work_bookings"]) {
      expect(phase4Sql).toContain(
        `alter table public.${table} enable row level security;`
      );
      expect(phase4Sql).toContain(
        `alter table public.${table} force row level security;`
      );
    }

    expect(phase4Sql).toContain("chk_work_posts_capacity");
    expect(phase4Sql).toContain("uq_work_applications_post_labour");
    expect(phase4Sql).toContain("uq_work_bookings_post_labour");
    expect(phase4Sql).toContain("for update");
    expect(phase4Sql).toContain("search_nearby_work_posts");
    expect(phase4Sql).toContain("get_work_post_detail");
    expect(phase4Sql).toContain("decide_work_application");
    expect(phase4Sql).toContain("create_booking_from_application");
    expect(phase4Sql).toContain("'work-images'");
  });

  it("enforces Phase 5 booking statuses, concurrency locks, notification dedupe, and participant-only RLS", () => {
    expect(phase5EnumSql).toContain("'pending_confirmation'");
    expect(phase5EnumSql).toContain("'disputed'");

    for (const table of ["booking_events", "notifications"]) {
      expect(phase5Sql).toContain(
        `alter table public.${table} enable row level security;`
      );
      expect(phase5Sql).toContain(
        `alter table public.${table} force row level security;`
      );
    }

    expect(phase5Sql).toContain("uq_notifications_recipient_dedupe");
    expect(phase5Sql).toContain("on conflict (recipient_id, dedupe_key)");
    expect(phase5Sql).toContain("transition_booking_status");
    expect(phase5Sql).toContain("get_my_bookings");
    expect(phase5Sql).toContain("get_booking_detail");
    expect(phase5Sql).toContain("using errcode = '40001'");
    expect(phase5Sql).toContain("when wb.status in ('confirmed', 'in_progress', 'disputed') then cp.phone");
    expect(phase5Sql).toContain("(wb.farmer_id = auth.uid() or wb.labour_id = auth.uid())");
  });

  it("enforces Phase 6 chat participant RLS, duplicate prevention, read receipt ownership, rate limits, private storage, and realtime", () => {
    for (const table of [
      "conversations",
      "chat_messages",
      "chat_attachments",
      "chat_message_reads",
      "user_blocks",
      "chat_reports",
    ]) {
      expect(phase6Sql).toContain(
        `alter table public.${table} enable row level security;`
      );
      expect(phase6Sql).toContain(
        `alter table public.${table} force row level security;`
      );
    }

    expect(phase6Sql).toContain("booking_id uuid not null unique");
    expect(phase6Sql).toContain("is_conversation_participant");
    expect(phase6Sql).toContain("Users can insert only their own read receipts");
    expect(phase6Sql).toContain("auth.uid() = user_id");
    expect(phase6Sql).toContain("using errcode = '42901'");
    expect(phase6Sql).toContain("Messaging is blocked between conversation participants");
    expect(phase6Sql).toContain("grant select (id, reporter_id, reported_user_id, conversation_id, message_id, reason_code, status, created_at)");
    expect(phase6Sql).toContain("evidence_snapshot");
    expect(phase6Sql).toContain("'chat-attachments'");
    expect(phase6Sql).toContain("emit_chat_notification");
    expect(phase6Sql).toContain("target_recipient_id = target_actor_id");
    expect(phase6Sql).toContain("alter publication supabase_realtime add table public.chat_messages");
    expect(phase6Sql).toContain("alter publication supabase_realtime add table public.chat_message_reads");
  });

  it("enforces Phase 7 vehicle RLS, private document isolation, overlap prevention, and polymorphic chat constraints", () => {
    for (const table of [
      "vehicles",
      "vehicle_private_documents",
      "vehicle_bookings",
      "vehicle_booking_events",
    ]) {
      expect(phase7Sql).toContain(
        `alter table public.${table} enable row level security;`
      );
      expect(phase7Sql).toContain(
        `alter table public.${table} force row level security;`
      );
    }

    expect(phase7Sql).toContain("protect_vehicle_privileged_columns");
    expect(phase7Sql).toContain("'vehicle-documents'");
    expect(phase7Sql).toContain("Only owning vehicle owner or admin can view private documents");
    expect(phase7Sql).toContain("'vehicle-photos'");
    expect(phase7Sql).toContain("search_nearby_vehicles");
    expect(phase7Sql).toContain("get_vehicle_detail");
    expect(phase7Sql).toContain("excl_vehicle_bookings_no_overlap");
    expect(phase7Sql).toContain("request_vehicle_booking");
    expect(phase7Sql).toContain("transition_vehicle_booking_status");
    expect(phase7Sql).toContain("emit_vehicle_booking_notification");
    expect(phase7Sql).toContain("chk_conversations_booking_kind");
    expect(phase7Sql).toContain("get_or_create_vehicle_booking_conversation");
    expect(phase7Sql).toContain("c.vehicle_owner_id = target_user_id");
    expect(phase7Sql).toContain("alter publication supabase_realtime add table public.vehicle_bookings");
  });

  it("enforces Phase 8 admin RLS, audit log immutability, evidence protection, and fraud safety rules", () => {
    for (const table of [
      "admin_audit_logs",
      "verification_requests",
      "fraud_alerts",
    ]) {
      expect(phase8Sql).toContain(
        `alter table public.${table} enable row level security;`
      );
      expect(phase8Sql).toContain(
        `alter table public.${table} force row level security;`
      );
    }

    expect(phase8Sql).toContain("prevent_admin_audit_mutation");
    expect(phase8Sql).toContain("before update or delete on public.admin_audit_logs");
    expect(phase8Sql).toContain("revoke all on public.admin_audit_logs from anon, authenticated;");
    expect(phase8Sql).toContain("protect_chat_report_evidence");
    expect(phase8Sql).toContain("Evidence snapshot is immutable and cannot be altered");
    expect(phase8Sql).toContain("'verification-documents'");
    expect(phase8Sql).toContain("Owners and admins can view verification documents");
    expect(phase8Sql).toContain("admin_log_vehicle_document_access");
    expect(phase8Sql).toContain("'vehicle_doc_viewed'");
    expect(phase8Sql).toContain("admin_list_chat_reports");
    expect(phase8Sql).toContain("admin_moderate_chat_report");
    expect(phase8Sql).toContain("public.transition_booking_status");
    expect(phase8Sql).toContain("public.transition_vehicle_booking_status");
    expect(phase8Sql).toContain("admin_scan_fraud_alerts");
    for (const signal of [
      "repeated_account_pattern",
      "excessive_cancellations",
      "multiple_reports_against_user",
      "suspicious_messaging_burst",
      "repeated_failed_verifications",
      "duplicated_vehicle_listings",
    ]) {
      expect(phase8Sql).toContain(signal);
    }
    expect(phase8Sql).toContain("uq_fraud_alerts_active_fingerprint");
    expect(phase8Sql).toContain("dismissed_false_positive");
    expect(phase8Sql).toContain("submit_user_verification_request");
    expect(phase8Sql).toContain("Submitting documents or requests NEVER sets role_verified = true automatically");
  });
});
