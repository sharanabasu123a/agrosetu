// @vitest-environment node
import { describe, expect, it } from "vitest";
import gitignoreText from "../../.gitignore?raw";
import stagingSrc from "../staging/live-supabase.test.ts?raw";
import sqlRegressionTest from "../../supabase/tests/rls_trigger_security_test.sql?raw";
import phase1Sql from "../../supabase/migrations/20261229000001_phase1_auth_profiles.sql?raw";
import phase2Sql from "../../supabase/migrations/20261229000002_phase2_profiles_and_roles.sql?raw";
import phase3Sql from "../../supabase/migrations/20261229000003_phase3_location_discovery.sql?raw";
import phase4Sql from "../../supabase/migrations/20261229000004_phase4_work_posts_and_applications.sql?raw";
import phase5EnumSql from "../../supabase/migrations/20261229000005_phase5_booking_enums.sql?raw";
import phase5Sql from "../../supabase/migrations/20261229000006_phase5_bookings_and_notifications.sql?raw";
import phase6Sql from "../../supabase/migrations/20261229000007_phase6_chat_and_messaging.sql?raw";
import phase7Sql from "../../supabase/migrations/20261229000008_phase7_vehicles_and_rentals.sql?raw";
import phase8Sql from "../../supabase/migrations/20261229000009_phase8_admin_moderation_fraud_audit.sql?raw";
import phase10Sql from "../../supabase/migrations/20261231000010_security_hardening.sql?raw";
import phase11Sql from "../../supabase/migrations/20261231000011_fix_work_posts_rls_recursion.sql?raw";
import phase12Sql from "../../supabase/migrations/20261231000012_fix_report_chat_content_ambiguity.sql?raw";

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

  it("prevents SECURITY DEFINER current_user bypass across all column and transition protection triggers", () => {
    const triggerChecks: { sql: string; fnName: string }[] = [
      { sql: phase1Sql, fnName: "protect_profile_privileged_columns" },
      { sql: phase4Sql, fnName: "validate_work_post_write" },
      { sql: phase7Sql, fnName: "protect_vehicle_privileged_columns" },
      { sql: phase8Sql, fnName: "protect_profile_privileged_columns" },
      { sql: phase8Sql, fnName: "protect_vehicle_doc_review_fields" },
    ];

    for (const { sql, fnName } of triggerChecks) {
      const startIdx = sql.indexOf(`create or replace function public.${fnName}(`);
      expect(startIdx).toBeGreaterThan(-1);
      const bodySlice = sql.slice(startIdx, startIdx + 1200);

      expect(bodySlice).toMatch(/security invoker/i);
      expect(bodySlice).not.toMatch(/security definer/i);
      expect(bodySlice).not.toMatch(/jwt_role/i);
      expect(bodySlice).not.toMatch(/current_setting\('request\.jwt\.claim\.role'/i);
      expect(bodySlice).toContain(
        "caller_role in ('postgres', 'supabase_admin', 'supabase_auth_admin', 'service_role')"
      );
    }

    // Ensure Phase 4 work post trigger guards accepted_workers_count tampering
    expect(phase4Sql).toContain("new.accepted_workers_count is distinct from old.accepted_workers_count and not is_backend");

    // Ensure Phase 8 protects profile id and vehicle doc review fields on BEFORE INSERT OR UPDATE
    const p8ProtectStart = phase8Sql.indexOf(
      "create or replace function public.protect_profile_privileged_columns("
    );
    const p8ProtectSlice = phase8Sql.slice(p8ProtectStart, p8ProtectStart + 1600);
    expect(p8ProtectSlice).toContain("new.id is distinct from old.id");
    expect(phase8Sql).toContain("before insert or update on public.vehicle_private_documents");
    expect(phase8Sql).toContain("new.review_status := 'pending'::public.vehicle_doc_review_status;");
  });

  it("revokes EXECUTE from PUBLIC and anon while preserving authenticated access and pinning helper search_path", () => {
    // 1. Explicit PUBLIC + anon revocation and authenticated grant
    expect(phase1Sql).toMatch(
      /revoke all on function public\.current_user_is_admin\(\) from public, anon;\s*grant execute on function public\.current_user_is_admin\(\) to authenticated;/i
    );
    expect(phase2Sql).toMatch(
      /revoke all on function public\.get_safe_profile_location\(uuid\) from public, anon;\s*grant execute on function public\.get_safe_profile_location\(uuid\) to authenticated;/i
    );
    expect(phase6Sql).toMatch(
      /revoke all on function public\.is_conversation_participant\(uuid, uuid\) from public, anon;\s*grant execute on function public\.is_conversation_participant\(uuid, uuid\) to authenticated;/i
    );
    expect(phase7Sql).toMatch(
      /revoke all on function public\.is_conversation_participant\(uuid, uuid\) from public, anon;\s*grant execute on function public\.is_conversation_participant\(uuid, uuid\) to authenticated;/i
    );

    // Guard against weaker single-target `from public;` revocations
    expect(phase1Sql).not.toMatch(/revoke all on function public\.current_user_is_admin\(\) from public;/i);
    expect(phase2Sql).not.toMatch(/revoke all on function public\.get_safe_profile_location\(uuid\) from public;/i);
    expect(phase6Sql).not.toMatch(/revoke all on function public\.is_conversation_participant\(uuid, uuid\) from public;/i);

    // 2. auth.uid() IS NULL rejection guard in get_safe_profile_location
    const safeLocStart = phase2Sql.indexOf("create or replace function public.get_safe_profile_location(");
    const safeLocEnd = phase2Sql.indexOf("revoke all on function public.get_safe_profile_location(");
    const safeLocBody = phase2Sql.slice(safeLocStart, safeLocEnd);
    expect(safeLocBody).toMatch(/if auth\.uid\(\) is null then/i);
    expect(safeLocBody).toMatch(/errcode = '42501'/i);

    // 3. Pin search_path = public on pure helper functions
    const setUpdatedStart = phase1Sql.indexOf("create or replace function public.set_updated_at()");
    expect(phase1Sql.slice(setUpdatedStart, setUpdatedStart + 250)).toMatch(/set search_path = public/i);

    const workTermsStart = phase5Sql.indexOf("create or replace function public.build_work_terms_snapshot(");
    expect(phase5Sql.slice(workTermsStart, workTermsStart + 350)).toMatch(/set search_path = public/i);

    const maskPhoneStart = phase8Sql.indexOf("create or replace function public.mask_phone_number(");
    expect(phase8Sql.slice(maskPhoneStart, maskPhoneStart + 350)).toMatch(/set search_path = public/i);
    expect(phase8Sql).toContain("revoke all on function public.mask_phone_number(text) from public, anon;");

    // 4. Repository hygiene & SQL regression script coverage
    expect(gitignoreText).toContain("supabase/.temp/");

    expect(sqlRegressionTest).toContain("has_function_privilege('anon'");
    expect(sqlRegressionTest).toContain("has_function_privilege('authenticated'");
  });

  it("enforces migration 0010 trigger/helper ACLs, closes membership oracle, scopes profile location, and enforces is_active", () => {
    // 1. Triggers & internal helpers revoked from public, anon, and authenticated
    for (const sig of [
      "public.handle_new_user()",
      "public.sync_user_contact_from_auth()",
      "public.protect_chat_report_evidence()",
      "public.prevent_admin_audit_mutation()",
      "public.is_conversation_participant(uuid, uuid)",
    ]) {
      expect(phase10Sql).toContain(sig);
    }

    expect(phase10Sql).toMatch(
      /revoke all on function public\.handle_new_user\(\)\s*from public, anon, authenticated;/i
    );
    expect(phase10Sql).toMatch(
      /revoke all on function public\.sync_user_contact_from_auth\(\)\s*from public, anon, authenticated;/i
    );
    expect(phase10Sql).toMatch(
      /revoke all on function public\.protect_chat_report_evidence\(\)\s*from public, anon, authenticated;/i
    );
    expect(phase10Sql).toMatch(
      /revoke all on function public\.prevent_admin_audit_mutation\(\)\s*from public, anon, authenticated;/i
    );
    expect(phase10Sql).toMatch(
      /revoke all on function public\.is_conversation_participant\(uuid, uuid\)\s*from public, anon, authenticated;/i
    );

    // 2. Inline RLS policies on chat_messages, chat_attachments, and chat_message_reads
    expect(phase10Sql).toContain("c.id = chat_messages.conversation_id");
    expect(phase10Sql).toContain("c.id = chat_attachments.conversation_id");
    expect(phase10Sql).toContain("c.id = chat_message_reads.conversation_id");
    expect(phase10Sql).toContain("Forbidden: cannot inspect another user conversation membership");

    // 3. Location scoping & authoritative is_active checks in Phase 5 RPCs
    const locStart = phase10Sql.indexOf("create or replace function public.get_safe_profile_location(");
    const locEnd = phase10Sql.indexOf("revoke all on function public.get_safe_profile_location(");
    const locBody = phase10Sql.slice(locStart, locEnd);
    expect(locBody).toContain("Account profile is inactive or unavailable");
    expect(locBody).toContain("public.work_applications wa");
    expect(locBody).toContain("public.work_bookings wb");
    expect(locBody).toContain("public.vehicle_bookings vb");

    for (const fn of [
      "create_booking_from_application",
      "decide_work_application",
      "withdraw_work_application",
    ]) {
      const fnStart = phase10Sql.indexOf(`create or replace function public.${fn}(`);
      expect(fnStart).toBeGreaterThan(-1);
      const fnSlice = phase10Sql.slice(fnStart, fnStart + 1200);
      expect(fnSlice).toContain("into caller_role, caller_active");
      expect(fnSlice).toContain("if not found or not caller_active then");
    }

    // 4. SQL regression suite covers 58/58 ACL matrix, 16/16 admin RPCs, oracle & trigger integrity
    expect(sqlRegressionTest).toContain("unrelated farmer location leaked");
    expect(sqlRegressionTest).toContain("suspended admin evaluated current_user_is_admin() = true");
    expect(sqlRegressionTest).toContain("suspended farmer called decide_work_application()");
    expect(sqlRegressionTest).toContain("v_definer_count <> 58");
    expect(sqlRegressionTest).toContain("v_missing_definer is not null");
    expect(sqlRegressionTest).toContain("internal is_conversation_participant oracle allowed cross-user check");
    expect(sqlRegressionTest).toContain("admin_resolve_booking_dispute('vehicle'");
    expect(sqlRegressionTest).toContain("admin_scan_fraud_alerts failed deduplication");
    expect(sqlRegressionTest).toContain("Service-role non-evidence note update preserved trigger integrity");
  });

  it("enforces complete 58/58 SQL ACL matrix, 54/54 PostgREST RPC matrix, 4/4 trigger tests, and 16/16 admin RPC tests", () => {
    const triggerOnlyFunctions = [
      "handle_new_user",
      "sync_user_contact_from_auth",
      "protect_chat_report_evidence",
      "prevent_admin_audit_mutation",
    ] as const;

    const internalHelperFunctions = [
      "emit_booking_notification",
      "emit_chat_notification",
      "emit_vehicle_booking_notification",
      "emit_admin_user_notification",
      "append_admin_audit_log",
    ] as const;

    const callableAppAndAdminFunctions = [
      // Membership helper (1 - internal / closed oracle)
      "is_conversation_participant",
      // Class B (32)
      "apply_for_work_post",
      "block_chat_user",
      "create_booking_from_application",
      "current_user_is_admin",
      "decide_work_application",
      "get_applications_for_work_post",
      "get_booking_detail",
      "get_conversation_detail",
      "get_conversation_messages",
      "get_my_bookings",
      "get_my_conversations",
      "get_my_labour_applications",
      "get_my_vehicle_bookings",
      "get_or_create_booking_conversation",
      "get_or_create_vehicle_booking_conversation",
      "get_safe_profile_location",
      "get_vehicle_booking_detail",
      "get_vehicle_detail",
      "get_work_post_detail",
      "mark_conversation_read",
      "mark_notification_read",
      "report_chat_content",
      "request_vehicle_booking",
      "search_nearby_labour",
      "search_nearby_vehicles",
      "search_nearby_work_posts",
      "send_chat_message",
      "submit_user_verification_request",
      "transition_booking_status",
      "transition_vehicle_booking_status",
      "unblock_chat_user",
      "withdraw_work_application",
      // Class C (16)
      "get_admin_dashboard_summary",
      "admin_list_users",
      "admin_set_user_suspension",
      "admin_list_verification_requests",
      "admin_review_verification",
      "admin_list_vehicle_documents",
      "admin_log_vehicle_document_access",
      "admin_review_vehicle_document",
      "admin_list_chat_reports",
      "admin_moderate_chat_report",
      "admin_list_booking_disputes",
      "admin_resolve_booking_dispute",
      "admin_scan_fraud_alerts",
      "admin_list_fraud_alerts",
      "admin_review_fraud_alert",
      "admin_list_audit_logs",
    ] as const;

    const all54PostgrestRpcFunctions = [
      ...internalHelperFunctions,
      ...callableAppAndAdminFunctions,
    ];
    const all58SecurityDefinerFunctions = [
      ...triggerOnlyFunctions,
      ...all54PostgrestRpcFunctions,
    ];

    expect(triggerOnlyFunctions).toHaveLength(4);
    expect(all54PostgrestRpcFunctions).toHaveLength(54);
    expect(all58SecurityDefinerFunctions).toHaveLength(58);
    expect(new Set(all58SecurityDefinerFunctions).size).toBe(58);

    // 1. SQL ACL matrix covers all 58/58 SECURITY DEFINER functions (including the 4 triggers)
    for (const fn of all58SecurityDefinerFunctions) {
      expect(sqlRegressionTest).toContain(`public.${fn}(`);
    }

    // 2. Trigger functions (4/4) are covered by SQL ACL, INSERT/UPDATE trigger tests, and mutation-protection tests
    for (const triggerFn of triggerOnlyFunctions) {
      expect(stagingSrc).toContain(`"${triggerFn}"`);
    }
    expect(sqlRegressionTest).toContain("handle_new_user() trigger did not populate labour profile");
    expect(sqlRegressionTest).toContain("sync_user_contact_from_auth() trigger did not sync updated phone");
    expect(sqlRegressionTest).toContain("service_role mutated chat_reports.evidence_snapshot");
    expect(sqlRegressionTest).toContain("service_role mutated admin_audit_logs");
    expect(stagingSrc).toContain("serviceEvidenceTamper");
    expect(stagingSrc).toContain("serviceAuditTamper");

    // 3. Active-admin 16/16 functional assertions present in Section 11c of SQL regression suite
    const activeAdminSection = sqlRegressionTest.slice(
      sqlRegressionTest.indexOf("-- 11c. Restored active admin succeeds")
    );
    for (const adminFn of callableAppAndAdminFunctions.slice(-16)) {
      expect(activeAdminSection).toContain(`public.${adminFn}(`);
    }

    // 4. PostgREST RPC matrix covers 54/54 non-trigger functions uniquely and excludes all 4 trigger functions
    expect(stagingSrc).toContain("anonDeniedRpcGroups");
    expect(stagingSrc).toContain("assertAnonRpcPermissionDenied(groupName, spec.fn, rpcRes.error)");
    expect(stagingSrc).not.toContain("expect(extractNonSecretErrorCode(rpcRes.error)).not.toBe(\"\")");

    const anonBlockStart = stagingSrc.indexOf("const anonDeniedRpcGroups");
    const anonBlockEnd = stagingSrc.indexOf("const allAnonEntries");
    expect(anonBlockStart).toBeGreaterThan(-1);
    expect(anonBlockEnd).toBeGreaterThan(anonBlockStart);
    const anonBlock = stagingSrc.slice(anonBlockStart, anonBlockEnd);
    const declaredFns = [...anonBlock.matchAll(/fn:\s*"([a-z0-9_]+)"/g)].map(
      (match) => match[1]
    );
    expect(declaredFns).toHaveLength(54);
    expect(new Set(declaredFns).size).toBe(54);
    for (const fn of all54PostgrestRpcFunctions) {
      expect(declaredFns).toContain(fn);
    }
    for (const triggerFn of triggerOnlyFunctions) {
      expect(declaredFns).not.toContain(triggerFn);
    }

    for (const group of [
      "authAndProfiles",
      "discoveryAndWork",
      "workBookingsAndNotifications",
      "chatAndMessaging",
      "vehiclesAndRentals",
      "verificationAndAdminModeration",
      "internalHelpers",
    ]) {
      expect(anonBlock).toContain(`${group}:`);
    }
  });
});

describe("Migration 0011 work_posts RLS recursion fix", () => {
  it("defines non-exposed private.is_accepted_work_applicant(uuid) with locked search_path, catalog preflight check, and least-privilege ACLs", () => {
    expect(phase11Sql).toMatch(/create schema if not exists private;/i);
    expect(phase11Sql).toMatch(
      /revoke all on schema private from public, anon;/i
    );
    expect(phase11Sql).toMatch(
      /grant usage on schema private to authenticated;/i
    );
    expect(phase11Sql).not.toMatch(/to authenticated,\s*service_role/i);
    expect(phase11Sql).toMatch(
      /create or replace function private\.is_accepted_work_applicant\(target_post_id uuid\)/i
    );
    expect(phase11Sql).toMatch(/security definer/i);
    expect(phase11Sql).toMatch(/set search_path = ''/i);
    expect(phase11Sql).toMatch(/auth\.uid\(\) is not null/i);
    expect(phase11Sql).toMatch(/wa\.labour_id = auth\.uid\(\)/i);
    expect(phase11Sql).toMatch(
      /revoke all on function private\.is_accepted_work_applicant\(uuid\) from public, anon, service_role;/i
    );
    expect(phase11Sql).toMatch(
      /grant execute on function private\.is_accepted_work_applicant\(uuid\) to authenticated;/i
    );

    const preflightStart = phase11Sql.indexOf("select (r.rolsuper or r.rolbypassrls)");
    const preflightEnd = phase11Sql.indexOf("end $$;", preflightStart);
    expect(preflightStart).toBeGreaterThan(-1);
    expect(preflightEnd).toBeGreaterThan(preflightStart);
    const preflightSql = phase11Sql.slice(preflightStart, preflightEnd);

    expect(preflightSql).toMatch(/join pg_namespace n on n\.oid = p\.pronamespace/i);
    expect(preflightSql).toMatch(/join pg_roles r on r\.oid = p\.proowner/i);
    expect(preflightSql).toMatch(/where n\.nspname = 'private'/i);
    expect(preflightSql).toMatch(/and p\.proname = 'is_accepted_work_applicant'/i);
    expect(preflightSql).toMatch(/and p\.pronargs = 1/i);
    expect(preflightSql).toMatch(/and p\.proargtypes\[0\] = 'uuid'::regtype/i);
    expect(preflightSql).not.toMatch(/pg_get_function_identity_arguments/i);
    expect(phase11Sql).not.toMatch(/pg_get_function_identity_arguments/i);
  });

  it("validates migration 0011 preflight finds the helper via catalog metadata and enforces owner SUPERUSER/BYPASSRLS", () => {
    const preflightStart = phase11Sql.indexOf("select (r.rolsuper or r.rolbypassrls)");
    const preflightEnd = phase11Sql.indexOf("end $$;", preflightStart);
    const preflightSql = phase11Sql.slice(preflightStart, preflightEnd);

    // Confirm the SQL query uses parameter-name-independent catalog predicates
    expect(preflightSql).toMatch(/p\.pronargs = 1/);
    expect(preflightSql).toMatch(/p\.proargtypes\[0\] = 'uuid'::regtype/);
    expect(preflightSql).toMatch(/if v_owner_bypass is distinct from true then\s+raise exception/i);

    type CatalogRole = { oid: number; rolname: string; rolsuper: boolean; rolbypassrls: boolean };
    type CatalogProc = {
      pronamespace: string;
      proname: string;
      pronargs: number;
      proargtypes: string[];
      proowner: number;
    };

    const runCatalogPreflight = (procs: CatalogProc[], roles: CatalogRole[]): boolean => {
      const matched = procs.find(
        (p) =>
          p.pronamespace === "private" &&
          p.proname === "is_accepted_work_applicant" &&
          p.pronargs === 1 &&
          p.proargtypes[0] === "uuid"
      );
      if (!matched) {
        return false;
      }
      const owner = roles.find((r) => r.oid === matched.proowner);
      return owner ? owner.rolsuper || owner.rolbypassrls : false;
    };

    // Hosted Supabase postgres role (non-superuser with BYPASSRLS) passes
    expect(
      runCatalogPreflight(
        [
          {
            pronamespace: "private",
            proname: "is_accepted_work_applicant",
            pronargs: 1,
            proargtypes: ["uuid"],
            proowner: 10,
          },
        ],
        [{ oid: 10, rolname: "postgres", rolsuper: false, rolbypassrls: true }]
      )
    ).toBe(true);

    // Local superuser postgres role passes
    expect(
      runCatalogPreflight(
        [
          {
            pronamespace: "private",
            proname: "is_accepted_work_applicant",
            pronargs: 1,
            proargtypes: ["uuid"],
            proowner: 10,
          },
        ],
        [{ oid: 10, rolname: "postgres", rolsuper: true, rolbypassrls: false }]
      )
    ).toBe(true);

    // Unprivileged owner lacking SUPERUSER and BYPASSRLS fails preflight
    expect(
      runCatalogPreflight(
        [
          {
            pronamespace: "private",
            proname: "is_accepted_work_applicant",
            pronargs: 1,
            proargtypes: ["uuid"],
            proowner: 20,
          },
        ],
        [{ oid: 20, rolname: "authenticated", rolsuper: false, rolbypassrls: false }]
      )
    ).toBe(false);

    // Wrong arity/type/schema does not match helper (v_owner_bypass stays null -> fails)
    expect(
      runCatalogPreflight(
        [
          {
            pronamespace: "public",
            proname: "is_accepted_work_applicant",
            pronargs: 1,
            proargtypes: ["uuid"],
            proowner: 10,
          },
          {
            pronamespace: "private",
            proname: "is_accepted_work_applicant",
            pronargs: 1,
            proargtypes: ["text"],
            proowner: 10,
          },
          {
            pronamespace: "private",
            proname: "is_accepted_work_applicant",
            pronargs: 2,
            proargtypes: ["uuid", "uuid"],
            proowner: 10,
          },
        ],
        [{ oid: 10, rolname: "postgres", rolsuper: true, rolbypassrls: true }]
      )
    ).toBe(false);
  });

  it("breaks work_posts <-> work_applications cycle while preserving authorization and conditional FORCE RLS", () => {
    expect(phase11Sql).toContain(
      'drop policy if exists "Farmers and accepted workers can select work posts" on public.work_posts;'
    );
    expect(phase11Sql).toContain(
      'create policy "Farmers and accepted workers can select work posts"'
    );

    const policyBody = phase11Sql.slice(
      phase11Sql.indexOf(
        'create policy "Farmers and accepted workers can select work posts"'
      ),
      phase11Sql.indexOf("from pg_class")
    );

    expect(policyBody).toMatch(/auth\.uid\(\) = farmer_id/i);
    expect(policyBody).toMatch(/public\.current_user_is_admin\(\)/i);
    expect(policyBody).toMatch(/share_exact_location = true/i);
    expect(policyBody).toMatch(
      /private\.is_accepted_work_applicant\(work_posts\.id\)/i
    );
    expect(policyBody).not.toMatch(/from public\.work_applications/i);

    expect(phase11Sql).toMatch(
      /alter table public\.work_posts force row level security;/i
    );
    expect(phase11Sql).toMatch(
      /alter table public\.work_applications force row level security;/i
    );
  });

  it("covers non-recursion, catalog preflight, cross-post isolation, and unauthorized denial in SQL and staging tests", () => {
    expect(sqlRegressionTest).toContain(
      "private.is_accepted_work_applicant(uuid)"
    );
    expect(sqlRegressionTest).toContain("and p.pronargs = 1");
    expect(sqlRegressionTest).toContain("and p.proargtypes[0] = 'uuid'::regtype");
    expect(sqlRegressionTest).toContain("v_preflight_count");
    expect(sqlRegressionTest).not.toMatch(
      /is_accepted_work_applicant[\s\S]{0,400}pg_get_function_identity_arguments\(p\.oid\)\s*=\s*'target_post_id uuid'/
    );
    expect(sqlRegressionTest).toContain(
      "has_schema_privilege('public', 'private', 'usage')"
    );
    expect(sqlRegressionTest).toContain(
      "has_schema_privilege('anon', 'private', 'usage')"
    );
    expect(sqlRegressionTest).toContain(
      "has_function_privilege('anon', 'private.is_accepted_work_applicant(uuid)', 'execute')"
    );
    expect(sqlRegressionTest).toContain(
      "has_function_privilege('service_role', 'private.is_accepted_work_applicant(uuid)', 'execute')"
    );
    expect(sqlRegressionTest).toContain("v_owner_bypass");
    expect(sqlRegressionTest).toContain("v_unpriv_role_bypass");
    expect(sqlRegressionTest).toMatch(
      /from pg_roles r\s+where r\.rolname = 'authenticated'/i
    );
    expect(sqlRegressionTest).not.toMatch(
      /join pg_roles r on r\.rolname = 'authenticated'/i
    );
    expect(sqlRegressionTest).toContain("v_rec_other_post_id");
    expect(sqlRegressionTest).toContain("null::uuid");
    expect(sqlRegressionTest).toContain("Recursion Regression Post Updated");
    expect(stagingSrc).toContain(
      "prevents work_posts/work_applications RLS recursion (42P17)"
    );
    expect(stagingSrc).toContain("adminPostSel");
  });

  it("verifies SQL regression handles PostgreSQL serialized empty search_path ('search_path=\"\"') without weakening unsafe path rejection", () => {
    // Migration 0011 defines strict empty search_path and schema-qualifies all internal references
    expect(phase11Sql).toMatch(/security definer\s+set search_path = ''/i);
    const helperStart = phase11Sql.indexOf("create or replace function private.is_accepted_work_applicant");
    const helperEnd = phase11Sql.indexOf("$$;", helperStart);
    const helperBody = phase11Sql.slice(helperStart, helperEnd);
    expect(helperBody).toContain("auth.uid()");
    expect(helperBody).toContain("public.work_applications");
    expect(helperBody).toContain("public.work_application_status");

    // SQL test must match PostgreSQL's quote_identifier('') output ('search_path=""') and forbid non-empty search_path entries
    expect(sqlRegressionTest).toContain("cfg in ('search_path=\"\"', 'search_path=')");
    expect(sqlRegressionTest).toContain("cfg like 'search_path=%'");
    expect(sqlRegressionTest).toContain("cfg not in ('search_path=\"\"', 'search_path=')");
    expect(sqlRegressionTest).not.toContain("coalesce('search_path=' = any(p.proconfig), false)");

    const hasStrictEmptySearchPath = (proconfig: string[] | null): boolean => {
      const entries = proconfig ?? [];
      const hasEmpty = entries.some(
        (cfg) => cfg === 'search_path=""' || cfg === "search_path="
      );
      const hasNonEmpty = entries.some(
        (cfg) =>
          cfg.startsWith("search_path=") &&
          cfg !== 'search_path=""' &&
          cfg !== "search_path="
      );
      return hasEmpty && !hasNonEmpty;
    };

    expect(hasStrictEmptySearchPath(['search_path=""'])).toBe(true);
    expect(hasStrictEmptySearchPath(["search_path="])).toBe(true);
    expect(hasStrictEmptySearchPath(null)).toBe(false);
    expect(hasStrictEmptySearchPath([])).toBe(false);
    expect(hasStrictEmptySearchPath(["search_path=public"])).toBe(false);
    expect(hasStrictEmptySearchPath(["search_path=public, pg_temp"])).toBe(false);
    expect(hasStrictEmptySearchPath(['search_path="", public'])).toBe(false);
    expect(hasStrictEmptySearchPath(['search_path=""', "search_path=public"])).toBe(false);
  });
});

describe("Migration 0012 report_chat_content 42702 ambiguity fix", () => {
  it("qualifies all table columns inside report_chat_content while preserving signature, behavior, SECURITY DEFINER, search_path, and ACLs", () => {
    expect(phase12Sql).toMatch(
      /create or replace function public\.report_chat_content\(\s*target_conversation_id uuid,\s*target_reason public\.chat_report_reason,\s*report_details text,\s*target_message_id uuid default null\s*\)/i
    );
    expect(phase12Sql).toMatch(
      /returns table \(\s*id uuid,\s*reason_code public\.chat_report_reason,\s*status public\.chat_report_status,\s*created_at timestamptz\s*\)/i
    );
    expect(phase12Sql).toMatch(/security definer/i);
    expect(phase12Sql).toMatch(/set search_path = public/i);
    expect(phase12Sql).toMatch(
      /select c\.\*\s+into conv\s+from public\.conversations c\s+where c\.id = target_conversation_id;/i
    );
    expect(phase12Sql).toMatch(
      /select m\.\*\s+into msg_rec\s+from public\.chat_messages m\s+where m\.id = target_message_id\s+and m\.conversation_id = target_conversation_id;/i
    );
    expect(phase12Sql).toMatch(
      /insert into public\.chat_reports as cr[\s\S]*?returning cr\.\* into created_report;/i
    );
    expect(phase12Sql).toMatch(
      /public\.is_conversation_participant\(conv\.id, caller_id\)/i
    );
    const fnStart = phase12Sql.indexOf("as $$");
    const fnEnd = phase12Sql.indexOf("$$;", fnStart);
    expect(fnStart).toBeGreaterThan(-1);
    expect(fnEnd).toBeGreaterThan(fnStart);
    const fnBody = phase12Sql.slice(fnStart, fnEnd);

    expect(fnBody).toMatch(/conv\.booking_type = 'vehicle'/i);
    expect(fnBody).not.toMatch(
      /(?:where|and)\s+(?:id|reason_code|status|created_at)\s*=/i
    );
    expect(fnBody).toMatch(
      /return query\s+select\s+created_report\.id,\s+created_report\.reason_code,\s+created_report\.status,\s+created_report\.created_at;/i
    );

    expect(phase12Sql).toMatch(
      /revoke all on function public\.report_chat_content\(\s*uuid,\s*public\.chat_report_reason,\s*text,\s*uuid\s*\) from public, anon;/i
    );
    expect(phase12Sql).toMatch(
      /grant execute on function public\.report_chat_content\(\s*uuid,\s*public\.chat_report_reason,\s*text,\s*uuid\s*\) to authenticated;/i
    );
  });

  it("tests message-scoped, conversation-scoped, mismatched-message, and unauthorized paths in SQL and staging tests", () => {
    expect(sqlRegressionTest).toContain(
      "Regression check reporting message id without 42702 ambiguity"
    );
    expect(sqlRegressionTest).toContain(
      "Regression check reporting conversation without message id"
    );
    expect(sqlRegressionTest).toContain("v_dummy_msg_id");
    expect(sqlRegressionTest).toContain("Unauthorized non-participant report attempt");
    expect(stagingSrc).toContain("convOnlyReportRes");
  });
});
