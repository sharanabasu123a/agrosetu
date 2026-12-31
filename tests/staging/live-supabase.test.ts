// @vitest-environment node
/**
 * Executable Live Staging Integration & Security Test Suite (Phase 10).
 *
 * IMPORTANT: Vitest does NOT automatically load `.env.staging.local`.
 * Load isolated staging variables explicitly into your PowerShell process
 * environment before running `npm run test:staging`:
 *   - AGRO_STAGING_SUPABASE_URL
 *   - AGRO_STAGING_SUPABASE_ANON_KEY
 *   - AGRO_STAGING_SUPABASE_SERVICE_ROLE_KEY (ephemeral test setup/cleanup only)
 *   - AGRO_STAGING_CONFIRMED=true
 *   - AGRO_STAGING_ALLOW_LOCALHOST=true (optional: required only for localhost CLI targets)
 *   - AGRO_PRODUCTION_SUPABASE_URL (optional: explicitly blocked from staging target overlap)
 *
 * Skips cleanly during offline `npm test` runs when ALL staging vars are unset.
 * Fails loudly before touching any account or DB if checks or partial config fail.
 */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Database, DatabaseUserRole } from "@/types";
import {
  assertAnonRpcPermissionDenied,
  extractNonSecretErrorCode,
  runWithSingleTransientRetry,
  validateStagingTargetEnv,
} from "./harness-safety";

function readProcessEnv(name: string): string {
  const procEnv = (
    globalThis as { process?: { env?: Record<string, string | undefined> } }
  ).process?.env;
  const metaEnv = import.meta.env as Record<string, string | undefined>;
  return (procEnv?.[name] ?? metaEnv[name] ?? "").trim();
}

const guardResult = validateStagingTargetEnv({
  stagingUrl: readProcessEnv("AGRO_STAGING_SUPABASE_URL"),
  anonKey: readProcessEnv("AGRO_STAGING_SUPABASE_ANON_KEY"),
  serviceKey: readProcessEnv("AGRO_STAGING_SUPABASE_SERVICE_ROLE_KEY"),
  confirmed: readProcessEnv("AGRO_STAGING_CONFIRMED").toLowerCase() === "true",
  allowLocalhost:
    readProcessEnv("AGRO_STAGING_ALLOW_LOCALHOST").toLowerCase() === "true",
  publicSupabaseUrl: readProcessEnv("PUBLIC_SUPABASE_URL"),
  serverSupabaseUrl: readProcessEnv("SUPABASE_URL"),
  productionSupabaseUrl: readProcessEnv("AGRO_PRODUCTION_SUPABASE_URL"),
});

const HAS_STAGING_ENV = guardResult.mode === "ready";
const STAGING_URL = guardResult.mode === "ready" ? guardResult.stagingUrl : "";
const STAGING_ANON_KEY = guardResult.mode === "ready" ? guardResult.anonKey : "";
const STAGING_SERVICE_KEY =
  guardResult.mode === "ready" ? guardResult.serviceKey : "";

const PNG_1X1_BYTES = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
  0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
  0x08, 0x06, 0x00, 0x00, 0x00, 0x1f, 0x15, 0xc4,
  0x89, 0x00, 0x00, 0x00, 0x0a, 0x49, 0x44, 0x41,
  0x54, 0x78, 0x9c, 0x63, 0x00, 0x01, 0x00, 0x00,
  0x05, 0x00, 0x01, 0x0d, 0x0a, 0x2d, 0xb4, 0x00,
  0x00, 0x00, 0x00, 0x49, 0x45, 0x4e, 0x44, 0xae,
  0x42, 0x60, 0x82,
]);

interface ActorHandle {
  id: string;
  role: DatabaseUserRole;
  client: SupabaseClient<Database>;
}

function waitForChannelSubscribed(
  channel: ReturnType<SupabaseClient<Database>["channel"]>,
  label: string,
  timeoutMs = 8000
): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(
        new Error(
          `Realtime channel (${label}) did not reach SUBSCRIBED within ${timeoutMs}ms (verify supabase_realtime publication).`
        )
      );
    }, timeoutMs);

    channel.subscribe((status) => {
      if (status === "SUBSCRIBED") {
        clearTimeout(timer);
        resolve();
      } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
        clearTimeout(timer);
        reject(new Error(`Realtime channel (${label}) error: ${status}`));
      }
    });
  });
}

describe.skipIf(!HAS_STAGING_ENV)(
  "Phase 10 Live Staging Supabase Security, Concurrency & Realtime Suite",
  () => {
    const runTag = `p10-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const testPassword = `AgroSetu!${Date.now()}#Staging`;

    let serviceClient: SupabaseClient<Database>;
    let anonClient: SupabaseClient<Database>;
    let farmer: ActorHandle;
    let labour: ActorHandle;
    let secondLabour: ActorHandle;
    let owner: ActorHandle;
    let admin: ActorHandle;

    const trackedVehicleIds: { id: string; ownerId: string }[] = [];
    const trackedWorkPostIds: { id: string; farmerId: string }[] = [];
    const trackedUserIds: { id: string; role: DatabaseUserRole }[] = [];
    const trackedStorageObjects: { bucket: string; path: string }[] = [];

    async function createStagingActor(
      tag: string,
      role: DatabaseUserRole
    ): Promise<ActorHandle> {
      const email = `${runTag}-${tag}@staging.agrosetu.test`;
      const signupRole = role === "admin" ? "farmer" : role;

      const { data: created, error: createErr } =
        await serviceClient.auth.admin.createUser({
          email,
          password: testPassword,
          email_confirm: true,
          user_metadata: {
            full_name: `Staging ${tag}`,
            role: signupRole,
            district: "Mandya",
            preferred_language: "en",
          },
        });

      if (createErr || !created.user) {
        throw new Error(`Failed to create staging ${tag}: ${createErr?.message}`);
      }

      trackedUserIds.push({ id: created.user.id, role });

      if (role === "admin") {
        const { error: promoErr } = await serviceClient
          .from("profiles")
          .update({ role: "admin", role_verified: true, is_active: true })
          .eq("id", created.user.id);
        if (promoErr) {
          throw new Error(`Failed to promote staging admin: ${promoErr.message}`);
        }
      }

      const client = createClient<Database>(STAGING_URL, STAGING_ANON_KEY, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
      const { error: loginErr } = await client.auth.signInWithPassword({
        email,
        password: testPassword,
      });
      if (loginErr) {
        throw new Error(`Failed to sign in staging ${tag}: ${loginErr.message}`);
      }

      return { id: created.user.id, role, client };
    }

    async function createIsolatedVehicle(titleSuffix: string): Promise<string> {
      const { data: veh, error } = await owner.client
        .from("vehicles")
        .insert({
          owner_id: owner.id,
          category: "tractor",
          title: `${runTag} ${titleSuffix}`,
          brand: "Mahindra",
          model: "575 DI",
          description: "Staging isolated vehicle listing",
          manufacturing_year: 2023,
          rental_rate_amount: 800,
          rental_rate_unit: "per_hour",
          availability_status: "available",
          listing_status: "active",
          latitude: 12.5218,
          longitude: 76.8951,
          service_radius_km: 25,
        })
        .select("id")
        .single();

      expect(error).toBeNull();
      expect(veh?.id).toBeTruthy();
      trackedVehicleIds.push({ id: veh!.id, ownerId: owner.id });
      return veh!.id;
    }

    async function createIsolatedWorkPost(titleSuffix: string): Promise<string> {
      const startDate = new Date(Date.now() + 172_800_000)
        .toISOString()
        .slice(0, 10);

      const { data: post, error } = await farmer.client
        .from("work_posts")
        .insert({
          farmer_id: farmer.id,
          title: `${runTag} ${titleSuffix}`,
          description: "Staging isolated single-slot work post",
          work_category: "harvesting",
          required_workers: 1,
          start_date: startDate,
          expected_duration_value: 2,
          expected_duration_unit: "days",
          wage_type: "daily",
          wage_amount: 600,
          latitude: 12.5218,
          longitude: 76.8951,
          status: "published",
        })
        .select("id")
        .single();

      expect(error).toBeNull();
      expect(post?.id).toBeTruthy();
      trackedWorkPostIds.push({ id: post!.id, farmerId: farmer.id });
      return post!.id;
    }

    beforeAll(async () => {
      serviceClient = createClient<Database>(STAGING_URL, STAGING_SERVICE_KEY, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
      anonClient = createClient<Database>(STAGING_URL, STAGING_ANON_KEY, {
        auth: { persistSession: false, autoRefreshToken: false },
      });

      [farmer, labour, secondLabour, owner, admin] = await Promise.all([
        createStagingActor("farmer", "farmer"),
        createStagingActor("labour", "labour"),
        createStagingActor("labour2", "labour"),
        createStagingActor("owner", "vehicle_owner"),
        createStagingActor("admin", "admin"),
      ]);
    }, 60_000);

    afterAll(async () => {
      if (!HAS_STAGING_ENV || !serviceClient) return;

      const summary = {
        runTag,
        storageRemoved: 0,
        vehiclesDeleted: 0,
        workPostsDeleted: 0,
        usersDeleted: 0,
        usersRetainedByAuditRestrict: 0,
        failures: [] as { step: string; errorCode: string }[],
      };

      for (const item of trackedStorageObjects) {
        const res = await runWithSingleTransientRetry(() =>
          serviceClient.storage.from(item.bucket).remove([item.path])
        );
        if (res.errorCode) {
          summary.failures.push({
            step: `storage:${item.bucket}`,
            errorCode: res.errorCode,
          });
        } else {
          summary.storageRemoved += 1;
        }
      }

      for (const v of trackedVehicleIds) {
        const res = await runWithSingleTransientRetry(async () =>
          await serviceClient
            .from("vehicles")
            .delete()
            .eq("id", v.id)
            .eq("owner_id", v.ownerId)
        );
        if (res.errorCode) {
          summary.failures.push({ step: "vehicle_delete", errorCode: res.errorCode });
        } else {
          summary.vehiclesDeleted += 1;
        }
      }

      for (const p of trackedWorkPostIds) {
        const res = await runWithSingleTransientRetry(async () =>
          await serviceClient
            .from("work_posts")
            .delete()
            .eq("id", p.id)
            .eq("farmer_id", p.farmerId)
        );
        if (res.errorCode) {
          summary.failures.push({ step: "work_post_delete", errorCode: res.errorCode });
        } else {
          summary.workPostsDeleted += 1;
        }
      }

      for (const actor of trackedUserIds) {
        const res = await runWithSingleTransientRetry(() =>
          serviceClient.auth.admin.deleteUser(actor.id)
        );
        if (!res.errorCode) {
          summary.usersDeleted += 1;
        } else if (actor.role === "admin") {
          // Admin accounts with audit log rows are intentionally retained by ON DELETE RESTRICT.
          summary.usersRetainedByAuditRestrict += 1;
        } else {
          summary.failures.push({
            step: `user_delete:${actor.role}`,
            errorCode: res.errorCode,
          });
        }
      }

      if (summary.failures.length > 0) {
        console.error("[Phase 10 Staging Cleanup Incomplete]", summary);
      } else {
        console.info("[Phase 10 Staging Cleanup Report]", summary);
      }
    }, 60_000);

    it(
      "denies anonymous SELECT, INSERT, UPDATE, and DELETE on protected tables and private Storage",
      async () => {
        // SELECT denials
        const profileSel = await anonClient.from("profiles").select("id").limit(1);
        expect(profileSel.data ?? []).toHaveLength(0);

        const bookingSel = await anonClient
          .from("work_bookings")
          .select("id")
          .limit(1);
        expect(bookingSel.data ?? []).toHaveLength(0);

        const auditSel = await anonClient
          .from("admin_audit_logs")
          .select("id")
          .limit(1);
        expect(auditSel.error ?? auditSel.data).toBeTruthy();
        expect(auditSel.data ?? []).toHaveLength(0);

        // INSERT / UPDATE / DELETE denials as anonymous caller
        const anonProfileInsert = await anonClient.from("profiles").insert({
          id: "00000000-0000-4000-8000-000000000099",
          full_name: "Anon Tamper",
        } as never);
        expect(anonProfileInsert.error).not.toBeNull();

        const anonPostInsert = await anonClient.from("work_posts").insert({
          farmer_id: farmer.id,
          title: "Anon Post",
          description: "Unauthorized insert test",
          work_category: "harvesting",
          required_workers: 1,
          start_date: "2027-01-01",
          expected_duration_value: 1,
          expected_duration_unit: "days",
          wage_type: "daily",
          wage_amount: 500,
          latitude: 12.5,
          longitude: 76.8,
        });
        expect(anonPostInsert.error).not.toBeNull();

        const anonProfileUpdate = await anonClient
          .from("profiles")
          .update({ full_name: "Anon Overwrite" })
          .eq("id", farmer.id);
        expect(anonProfileUpdate.error).not.toBeNull();

        const anonProfileDelete = await anonClient
          .from("profiles")
          .delete()
          .eq("id", farmer.id);
        expect(anonProfileDelete.error).not.toBeNull();

        const storageRes = await anonClient.storage
          .from("vehicle-documents")
          .list(owner.id);
        expect(storageRes.data ?? []).toHaveLength(0);

        // PostgREST RPC anonymous denial coverage for all 54 non-trigger SECURITY DEFINER functions
        // (48 app/admin RPCs + 5 internal helpers + is_conversation_participant; strict 42501 check).
        // The 4 RETURNS trigger functions are intentionally excluded by PostgREST schema cache
        // (t.oid <> 'trigger'::regtype) and are verified separately via SQL ACL & trigger tests.
        const EXCLUDED_POSTGREST_TRIGGER_FUNCTIONS = [
          "handle_new_user",
          "sync_user_contact_from_auth",
          "protect_chat_report_evidence",
          "prevent_admin_audit_mutation",
        ] as const;

        const ZERO_UUID = "00000000-0000-4000-8000-000000000001";
        const anonDeniedRpcGroups: Record<
          string,
          Array<{ fn: string; args: Record<string, unknown> }>
        > = {
          authAndProfiles: [
            { fn: "current_user_is_admin", args: {} },
            {
              fn: "get_safe_profile_location",
              args: { target_user_id: farmer.id },
            },
          ],
          discoveryAndWork: [
            {
              fn: "search_nearby_labour",
              args: { center_lat: 12.52, center_lng: 76.89 },
            },
            {
              fn: "search_nearby_work_posts",
              args: { center_lat: 12.52, center_lng: 76.89 },
            },
            { fn: "get_work_post_detail", args: { target_post_id: ZERO_UUID } },
            { fn: "apply_for_work_post", args: { target_post_id: ZERO_UUID } },
            {
              fn: "withdraw_work_application",
              args: { target_application_id: ZERO_UUID },
            },
            {
              fn: "decide_work_application",
              args: {
                target_application_id: ZERO_UUID,
                next_status: "rejected",
              },
            },
            {
              fn: "get_applications_for_work_post",
              args: { target_post_id: ZERO_UUID },
            },
            { fn: "get_my_labour_applications", args: {} },
          ],
          workBookingsAndNotifications: [
            {
              fn: "create_booking_from_application",
              args: { target_application_id: ZERO_UUID },
            },
            {
              fn: "transition_booking_status",
              args: {
                target_booking_id: ZERO_UUID,
                booking_action: "confirm",
              },
            },
            { fn: "get_my_bookings", args: {} },
            { fn: "get_booking_detail", args: { target_booking_id: ZERO_UUID } },
            { fn: "mark_notification_read", args: {} },
          ],
          chatAndMessaging: [
            {
              fn: "is_conversation_participant",
              args: {
                target_conversation_id: ZERO_UUID,
                target_user_id: farmer.id,
              },
            },
            {
              fn: "get_or_create_booking_conversation",
              args: { target_booking_id: ZERO_UUID },
            },
            { fn: "get_my_conversations", args: {} },
            {
              fn: "get_conversation_detail",
              args: { target_conversation_id: ZERO_UUID },
            },
            {
              fn: "get_conversation_messages",
              args: { target_conversation_id: ZERO_UUID },
            },
            {
              fn: "send_chat_message",
              args: {
                target_conversation_id: ZERO_UUID,
                message_body: "Anon PostgREST probe message",
              },
            },
            {
              fn: "mark_conversation_read",
              args: { target_conversation_id: ZERO_UUID },
            },
            {
              fn: "block_chat_user",
              args: { target_conversation_id: ZERO_UUID },
            },
            {
              fn: "unblock_chat_user",
              args: { target_conversation_id: ZERO_UUID },
            },
            {
              fn: "report_chat_content",
              args: {
                target_conversation_id: ZERO_UUID,
                target_reason: "spam",
                report_details: "Anon PostgREST probe details",
              },
            },
          ],
          vehiclesAndRentals: [
            {
              fn: "search_nearby_vehicles",
              args: { center_lat: 12.52, center_lng: 76.89 },
            },
            {
              fn: "get_vehicle_detail",
              args: { target_vehicle_id: ZERO_UUID },
            },
            {
              fn: "request_vehicle_booking",
              args: {
                target_vehicle_id: ZERO_UUID,
                requested_start_at: "2027-01-01T08:00:00Z",
                requested_end_at: "2027-01-01T12:00:00Z",
              },
            },
            {
              fn: "transition_vehicle_booking_status",
              args: {
                target_booking_id: ZERO_UUID,
                booking_action: "accept",
              },
            },
            { fn: "get_my_vehicle_bookings", args: {} },
            {
              fn: "get_vehicle_booking_detail",
              args: { target_booking_id: ZERO_UUID },
            },
            {
              fn: "get_or_create_vehicle_booking_conversation",
              args: { target_vehicle_booking_id: ZERO_UUID },
            },
          ],
          verificationAndAdminModeration: [
            { fn: "submit_user_verification_request", args: {} },
            { fn: "get_admin_dashboard_summary", args: {} },
            { fn: "admin_list_users", args: {} },
            {
              fn: "admin_set_user_suspension",
              args: {
                target_user_id: farmer.id,
                next_active: false,
                reason_text: "Anon tamper attempt",
              },
            },
            { fn: "admin_list_verification_requests", args: {} },
            {
              fn: "admin_review_verification",
              args: { target_request_id: ZERO_UUID, next_status: "approved" },
            },
            { fn: "admin_list_vehicle_documents", args: {} },
            {
              fn: "admin_log_vehicle_document_access",
              args: { target_doc_id: ZERO_UUID },
            },
            {
              fn: "admin_review_vehicle_document",
              args: { target_doc_id: ZERO_UUID, next_status: "rejected" },
            },
            { fn: "admin_list_chat_reports", args: {} },
            {
              fn: "admin_moderate_chat_report",
              args: { target_report_id: ZERO_UUID, next_status: "resolved" },
            },
            { fn: "admin_list_booking_disputes", args: {} },
            {
              fn: "admin_resolve_booking_dispute",
              args: {
                booking_kind: "work",
                target_booking_id: ZERO_UUID,
                decision_action: "resolve_complete",
                reason_text: "Anon tamper attempt",
              },
            },
            { fn: "admin_scan_fraud_alerts", args: {} },
            { fn: "admin_list_fraud_alerts", args: {} },
            {
              fn: "admin_review_fraud_alert",
              args: {
                target_alert_id: ZERO_UUID,
                next_status: "dismissed_false_positive",
              },
            },
            { fn: "admin_list_audit_logs", args: {} },
          ],
          internalHelpers: [
            {
              fn: "emit_booking_notification",
              args: {
                target_recipient_id: farmer.id,
                target_actor_id: owner.id,
                target_booking_id: ZERO_UUID,
                target_post_id: ZERO_UUID,
                target_event_type: "booking_probe",
                target_title: "Probe title",
                target_body: "Probe body",
                target_dedupe_key: "probe-booking-key",
              },
            },
            {
              fn: "emit_chat_notification",
              args: {
                target_recipient_id: farmer.id,
                target_actor_id: owner.id,
                target_conversation_id: ZERO_UUID,
                target_booking_id: ZERO_UUID,
                target_post_id: ZERO_UUID,
                target_title: "Probe title",
                target_body: "Probe body",
                target_dedupe_key: "probe-chat-key",
              },
            },
            {
              fn: "emit_vehicle_booking_notification",
              args: {
                target_recipient_id: farmer.id,
                target_actor_id: owner.id,
                target_vehicle_booking_id: ZERO_UUID,
                target_vehicle_id: ZERO_UUID,
                target_event_type: "vehicle_probe",
                target_title: "Probe title",
                target_body: "Probe body",
                target_dedupe_key: "probe-vehicle-key",
              },
            },
            {
              fn: "emit_admin_user_notification",
              args: {
                target_recipient_id: farmer.id,
                target_actor_id: admin.id,
                notif_event_type: "account_moderation",
                notif_title: "Probe title",
                notif_body: "Probe body",
                dedupe_identifier: "probe-admin-key",
              },
            },
            {
              fn: "append_admin_audit_log",
              args: {
                actor_admin_id: admin.id,
                act_type: "fraud_scan_run",
                ent_type: "system",
              },
            },
          ],
        };

        const allAnonEntries = Object.values(anonDeniedRpcGroups).flat();
        const uniqueAnonFns = new Set(allAnonEntries.map((entry) => entry.fn));
        expect(allAnonEntries).toHaveLength(54);
        expect(uniqueAnonFns.size).toBe(54);
        for (const triggerFn of EXCLUDED_POSTGREST_TRIGGER_FUNCTIONS) {
          expect(uniqueAnonFns.has(triggerFn)).toBe(false);
        }

        const rawAnonRpc = anonClient.rpc.bind(anonClient) as unknown as (
          fn: string,
          args?: Record<string, unknown>
        ) => Promise<{ error: unknown }>;

        for (const [groupName, specs] of Object.entries(anonDeniedRpcGroups)) {
          for (const spec of specs) {
            const rpcRes = await rawAnonRpc(spec.fn, spec.args);
            assertAnonRpcPermissionDenied(groupName, spec.fn, rpcRes.error);
          }
        }

        const farmerLocRes = await farmer.client.rpc("get_safe_profile_location", {
          target_user_id: farmer.id,
        });
        expect(farmerLocRes.error).toBeNull();
        expect(farmerLocRes.data ?? []).toHaveLength(1);

        // Unrelated user location lookup must return 0 rows
        const unrelatedLocRes = await farmer.client.rpc(
          "get_safe_profile_location",
          {
            target_user_id: secondLabour.id,
          }
        );
        expect(unrelatedLocRes.error).toBeNull();
        expect(unrelatedLocRes.data ?? []).toHaveLength(0);

        // Authenticated client cannot call is_conversation_participant directly (oracle closed)
        const authOracleRes = await farmer.client.rpc(
          "is_conversation_participant",
          {
            target_conversation_id: "00000000-0000-4000-8000-000000000001",
            target_user_id: owner.id,
          }
        );
        assertAnonRpcPermissionDenied(
          "authenticatedOracle",
          "is_conversation_participant",
          authOracleRes.error
        );

        const farmerAdminCheck = await farmer.client.rpc("current_user_is_admin");
        expect(farmerAdminCheck.error).toBeNull();
        expect(farmerAdminCheck.data).toBe(false);

        const adminSelfCheck = await admin.client.rpc("current_user_is_admin");
        expect(adminSelfCheck.error).toBeNull();
        expect(adminSelfCheck.data).toBe(true);
      },
      20_000
    );

    it(
      "blocks role/id/active self-escalation for normal users while allowing safe updates, admin, and service-role operations",
      async () => {
        for (const actor of [farmer, labour, owner]) {
          const { error: idErr } = await actor.client
            .from("profiles")
            .update({ id: admin.id } as never)
            .eq("id", actor.id);
          expect(idErr).not.toBeNull();

          const { error: roleErr } = await actor.client
            .from("profiles")
            .update({ role: "admin" } as never)
            .eq("id", actor.id);
          expect(roleErr).not.toBeNull();

          const { error: verifErr } = await actor.client
            .from("profiles")
            .update({ role_verified: true } as never)
            .eq("id", actor.id);
          expect(verifErr).not.toBeNull();

          const { error: activeErr } = await actor.client
            .from("profiles")
            .update({ is_active: false } as never)
            .eq("id", actor.id);
          expect(activeErr).not.toBeNull();

          const { error: summaryErr } = await actor.client.rpc(
            "get_admin_dashboard_summary"
          );
          expect(summaryErr).not.toBeNull();
        }

        // Normal user IS permitted to update safe profile columns
        const { error: safeUpdateErr } = await farmer.client
          .from("profiles")
          .update({ village: "Kirangoor" })
          .eq("id", farmer.id);
        expect(safeUpdateErr).toBeNull();

        // Normal vehicle owner cannot directly self-verify a vehicle
        const vId = await createIsolatedVehicle("Trigger Guard Tractor");
        const { error: selfVerifyVehErr } = await owner.client
          .from("vehicles")
          .update({ registration_verified: true } as never)
          .eq("id", vId);
        expect(selfVerifyVehErr).not.toBeNull();

        // Admin user can fetch dashboard summary and suspend/restore non-admin user
        const adminSummary = await admin.client.rpc("get_admin_dashboard_summary");
        expect(adminSummary.error).toBeNull();

        const suspendRes = await admin.client.rpc("admin_set_user_suspension", {
          target_user_id: secondLabour.id,
          next_active: false,
          reason_text: "Trigger admin test suspend",
        });
        expect(suspendRes.error).toBeNull();

        // Suspended account holding existing JWT cannot use location or mutation RPCs
        const suspendedLocRes = await secondLabour.client.rpc(
          "get_safe_profile_location",
          { target_user_id: secondLabour.id }
        );
        expect(suspendedLocRes.error).not.toBeNull();

        const suspendedWithdrawRes = await secondLabour.client.rpc(
          "withdraw_work_application",
          { target_application_id: "00000000-0000-4000-8000-000000000009" }
        );
        expect(suspendedWithdrawRes.error).not.toBeNull();

        const restoreRes = await admin.client.rpc("admin_set_user_suspension", {
          target_user_id: secondLabour.id,
          next_active: true,
          reason_text: "Trigger admin test restore",
        });
        expect(restoreRes.error).toBeNull();

        // Service-role client is allowed to manage privileged profile columns directly
        const svcSet = await serviceClient
          .from("profiles")
          .update({ role_verified: true })
          .eq("id", farmer.id);
        expect(svcSet.error).toBeNull();

        const svcReset = await serviceClient
          .from("profiles")
          .update({ role_verified: false })
          .eq("id", farmer.id);
        expect(svcReset.error).toBeNull();
      },
      25_000
    );

    it(
      "enforces verification request submission safety, cross-user isolation, and admin approval",
      async () => {
        const docPath = `${farmer.id}/${runTag}-verif.png`;
        const upload = await farmer.client.storage
          .from("verification-documents")
          .upload(docPath, PNG_1X1_BYTES, { contentType: "image/png" });
        expect(upload.error).toBeNull();
        trackedStorageObjects.push({
          bucket: "verification-documents",
          path: docPath,
        });

        const sub = await farmer.client.rpc("submit_user_verification_request", {
          submission_notes_text: "Staging Mandya KYC note",
          doc_paths: [docPath],
        });
        expect(sub.error).toBeNull();
        expect(sub.data?.status).toBe("pending");

        const { data: profBefore } = await farmer.client
          .from("profiles")
          .select("role_verified")
          .eq("id", farmer.id)
          .single();
        expect(profBefore?.role_verified).toBe(false);

        const crossVerif = await labour.client
          .from("verification_requests")
          .select("id")
          .eq("user_id", farmer.id);
        expect(crossVerif.data ?? []).toHaveLength(0);

        const crossSigned = await labour.client.storage
          .from("verification-documents")
          .createSignedUrl(docPath, 60);
        expect(crossSigned.error).not.toBeNull();

        const selfApproveAttempt = await farmer.client.rpc(
          "admin_review_verification",
          {
            target_request_id: sub.data!.id,
            next_status: "approved",
            reason_text: "Unauthorized self-approval attempt",
          }
        );
        expect(selfApproveAttempt.error).not.toBeNull();

        const approveRes = await admin.client.rpc("admin_review_verification", {
          target_request_id: sub.data!.id,
          next_status: "approved",
          reason_text: "Staging KYC check passed",
        });
        expect(approveRes.error).toBeNull();

        const { data: profAfter } = await farmer.client
          .from("profiles")
          .select("role_verified")
          .eq("id", farmer.id)
          .single();
        expect(profAfter?.role_verified).toBe(true);
      },
      25_000
    );

    it(
      "enforces private vehicle document RLS, audited admin signed URLs, and expired signed URL rejection",
      async () => {
        const vehicleId = await createIsolatedVehicle("RC Check Tractor");

        const rcPath = `${owner.id}/${runTag}-rc.png`;
        const rcUpload = await owner.client.storage
          .from("vehicle-documents")
          .upload(rcPath, PNG_1X1_BYTES, { contentType: "image/png" });
        expect(rcUpload.error).toBeNull();
        trackedStorageObjects.push({ bucket: "vehicle-documents", path: rcPath });

        const { data: docRow, error: docErr } = await owner.client
          .from("vehicle_private_documents")
          .insert({
            vehicle_id: vehicleId,
            owner_id: owner.id,
            registration_number: `KA11${Date.now().toString().slice(-4)}`,
            document_type: "rc",
            storage_path: rcPath,
            mime_type: "image/png",
            file_size_bytes: PNG_1X1_BYTES.byteLength,
          })
          .select("*")
          .single();
        expect(docErr).toBeNull();

        const farmerDocSelect = await farmer.client
          .from("vehicle_private_documents")
          .select("id")
          .eq("id", docRow!.id);
        expect(farmerDocSelect.data ?? []).toHaveLength(0);

        const farmerSigned = await farmer.client.storage
          .from("vehicle-documents")
          .createSignedUrl(rcPath, 60);
        expect(farmerSigned.error).not.toBeNull();

        const accessRes = await admin.client.rpc(
          "admin_log_vehicle_document_access",
          { target_doc_id: docRow!.id }
        );
        expect(accessRes.error).toBeNull();

        const shortSigned = await admin.client.storage
          .from("vehicle-documents")
          .createSignedUrl(rcPath, 2);
        expect(shortSigned.error).toBeNull();
        const url = shortSigned.data!.signedUrl;

        const immediateFetch = await fetch(url);
        expect(immediateFetch.ok).toBe(true);

        await new Promise((resolve) => setTimeout(resolve, 4000));
        const expiredFetch = await fetch(url);
        expect(expiredFetch.ok).toBe(false);
      },
      25_000
    );

    it(
      "enforces concurrent vehicle booking requests and overlapping exclusion independently",
      async () => {
        const vehicleId = await createIsolatedVehicle("Concurrency Tractor");

        const startIso = new Date(Date.now() + 86_400_000).toISOString();
        const endIso = new Date(Date.now() + 86_400_000 + 14_400_000).toISOString();

        const [reqA, reqB] = await Promise.all([
          farmer.client.rpc("request_vehicle_booking", {
            target_vehicle_id: vehicleId,
            requested_start_at: startIso,
            requested_end_at: endIso,
          }),
          farmer.client.rpc("request_vehicle_booking", {
            target_vehicle_id: vehicleId,
            requested_start_at: startIso,
            requested_end_at: endIso,
          }),
        ]);
        expect(reqA.error).toBeNull();
        expect(reqB.error).toBeNull();
        expect(reqA.data!.id).not.toBe(reqB.data!.id);

        await owner.client.rpc("transition_vehicle_booking_status", {
          target_booking_id: reqA.data!.id,
          booking_action: "accept",
        });
        await owner.client.rpc("transition_vehicle_booking_status", {
          target_booking_id: reqB.data!.id,
          booking_action: "accept",
        });

        const [confirmA, confirmB] = await Promise.all([
          farmer.client.rpc("transition_vehicle_booking_status", {
            target_booking_id: reqA.data!.id,
            booking_action: "confirm",
          }),
          farmer.client.rpc("transition_vehicle_booking_status", {
            target_booking_id: reqB.data!.id,
            booking_action: "confirm",
          }),
        ]);

        const successes = [confirmA, confirmB].filter((r) => r.error === null);
        const failures = [confirmA, confirmB].filter((r) => r.error !== null);
        expect(successes).toHaveLength(1);
        expect(failures).toHaveLength(1);
      },
      25_000
    );

    it(
      "enforces work capacity, chat attachment authorization, Realtime isolation, report evidence privacy, and immutable audit logs",
      async () => {
        const workPostId = await createIsolatedWorkPost("Harvest Crew");

        const app1 = await labour.client.rpc("apply_for_work_post", {
          target_post_id: workPostId,
          applicant_note: "Available",
        });
        const app2 = await secondLabour.client.rpc("apply_for_work_post", {
          target_post_id: workPostId,
          applicant_note: "Also available",
        });
        expect(app1.error).toBeNull();
        expect(app2.error).toBeNull();

        const accept1 = await farmer.client.rpc("decide_work_application", {
          target_application_id: app1.data!.id,
          next_status: "accepted",
        });
        expect(accept1.error).toBeNull();

        const accept2 = await farmer.client.rpc("decide_work_application", {
          target_application_id: app2.data!.id,
          next_status: "accepted",
        });
        expect(accept2.error).not.toBeNull();

        const bookingRes = await farmer.client.rpc(
          "create_booking_from_application",
          { target_application_id: app1.data!.id }
        );
        expect(bookingRes.error).toBeNull();
        const bookingId = bookingRes.data!.id;

        await labour.client.rpc("transition_booking_status", {
          target_booking_id: bookingId,
          booking_action: "confirm",
        });

        const convRes = await farmer.client.rpc(
          "get_or_create_booking_conversation",
          { target_booking_id: bookingId }
        );
        expect(convRes.error).toBeNull();
        const conversationId = convRes.data!.id;

        // Unrelated owner cannot call send_chat_message or sign private chat attachments
        const intruderSend = await owner.client.rpc("send_chat_message", {
          target_conversation_id: conversationId,
          message_body: "Unauthorized intruder message",
        });
        expect(intruderSend.error).not.toBeNull();

        const attachmentPath = `${conversationId}/${farmer.id}/${runTag}-chat.png`;
        const attUpload = await farmer.client.storage
          .from("chat-attachments")
          .upload(attachmentPath, PNG_1X1_BYTES, { contentType: "image/png" });
        expect(attUpload.error).toBeNull();
        trackedStorageObjects.push({
          bucket: "chat-attachments",
          path: attachmentPath,
        });

        const participantSignedAtt = await labour.client.storage
          .from("chat-attachments")
          .createSignedUrl(attachmentPath, 60);
        expect(participantSignedAtt.error).toBeNull();

        const intruderSignedAtt = await owner.client.storage
          .from("chat-attachments")
          .createSignedUrl(attachmentPath, 60);
        expect(intruderSignedAtt.error).not.toBeNull();

        // Event-based Realtime verification + unauthorized subscriber isolation
        const expectedBody = `Live Realtime isolation ${runTag}`;
        const intruderEvents: string[] = [];

        let resolveAuthorizedMsg!: (body: string) => void;
        let rejectAuthorizedMsg!: (err: Error) => void;
        const authorizedMsgPromise = new Promise<string>((resolve, reject) => {
          resolveAuthorizedMsg = resolve;
          rejectAuthorizedMsg = reject;
        });

        const labourChannel = labour.client
          .channel(`staging-auth-${conversationId}`)
          .on(
            "postgres_changes",
            {
              event: "INSERT",
              schema: "public",
              table: "chat_messages",
              filter: `conversation_id=eq.${conversationId}`,
            },
            (payload) => {
              const row = payload.new as { body?: string };
              if (row?.body === expectedBody) {
                resolveAuthorizedMsg(row.body);
              }
            }
          );

        const intruderChannel = owner.client
          .channel(`staging-intruder-${conversationId}`)
          .on(
            "postgres_changes",
            {
              event: "INSERT",
              schema: "public",
              table: "chat_messages",
              filter: `conversation_id=eq.${conversationId}`,
            },
            (payload) => {
              const row = payload.new as { body?: string };
              if (row?.body) intruderEvents.push(row.body);
            }
          );

        let sentMsgId = "";
        try {
          await Promise.all([
            waitForChannelSubscribed(labourChannel, "labour-participant"),
            waitForChannelSubscribed(intruderChannel, "unrelated-owner"),
          ]);

          const timeoutHandle = setTimeout(() => {
            rejectAuthorizedMsg(
              new Error(
                "Authorized subscriber did not receive chat_messages INSERT event within 8000ms."
              )
            );
          }, 8000);

          const msgRes = await farmer.client.rpc("send_chat_message", {
            target_conversation_id: conversationId,
            message_body: expectedBody,
            client_msg_id: `${runTag}-rt-1`,
          });
          expect(msgRes.error).toBeNull();
          sentMsgId = msgRes.data!.id;

          const receivedBody = await authorizedMsgPromise;
          clearTimeout(timeoutHandle);
          expect(receivedBody).toBe(expectedBody);

          // Bounded observation window verifying unrelated subscriber received zero events
          await new Promise((resolve) => setTimeout(resolve, 1200));
          expect(intruderEvents).toHaveLength(0);
        } finally {
          await labour.client.removeChannel(labourChannel).catch(() => undefined);
          await owner.client.removeChannel(intruderChannel).catch(() => undefined);
        }

        // Block enforcement
        const blockRes = await farmer.client.rpc("block_chat_user", {
          target_conversation_id: conversationId,
          block_reason: "Staging block check",
        });
        expect(blockRes.error).toBeNull();

        const blockedSend = await labour.client.rpc("send_chat_message", {
          target_conversation_id: conversationId,
          message_body: "Blocked sender message",
        });
        expect(blockedSend.error).not.toBeNull();

        const unblockRes = await farmer.client.rpc("unblock_chat_user", {
          target_conversation_id: conversationId,
        });
        expect(unblockRes.error).toBeNull();

        // Chat reporting + strict negative evidence & report mutation assertions
        const reportRes = await farmer.client.rpc("report_chat_content", {
          target_conversation_id: conversationId,
          target_reason: "spam",
          report_details: "Staging evidence isolation verification",
          target_message_id: sentMsgId,
        });
        expect(reportRes.error).toBeNull();
        const reportId = reportRes.data?.[0]?.id;
        expect(reportId).toBeTruthy();

        const convOnlyReportRes = await farmer.client.rpc("report_chat_content", {
          target_conversation_id: conversationId,
          target_reason: "other",
          report_details: "Conversation-level report without message_id",
        });
        expect(convOnlyReportRes.error).toBeNull();
        expect(convOnlyReportRes.data?.[0]?.id).toBeTruthy();

        const farmerEvidenceRead = await farmer.client
          .from("chat_reports")
          .select("evidence_snapshot")
          .eq("id", reportId!);
        expect(farmerEvidenceRead.error).not.toBeNull();

        const labourEvidenceRead = await labour.client
          .from("chat_reports")
          .select("evidence_snapshot")
          .eq("id", reportId!);
        expect(labourEvidenceRead.error).not.toBeNull();

        const farmerMutateReport = await farmer.client
          .from("chat_reports")
          .update({ status: "dismissed" } as never)
          .eq("id", reportId!);
        expect(farmerMutateReport.error).not.toBeNull();

        const labourMutateReport = await labour.client
          .from("chat_reports")
          .update({ status: "dismissed" } as never)
          .eq("id", reportId!);
        expect(labourMutateReport.error).not.toBeNull();

        const ownerAdminReports = await owner.client.rpc(
          "admin_list_chat_reports",
          { filter_status: "all" }
        );
        expect(ownerAdminReports.error).not.toBeNull();

        const adminReports = await admin.client.rpc("admin_list_chat_reports", {
          filter_status: "all",
        });
        expect(adminReports.error).toBeNull();
        expect(
          adminReports.data?.some((r) => r.conversation_id === conversationId)
        ).toBe(true);

        // Complete booking -> read-only chat check
        await farmer.client.rpc("transition_booking_status", {
          target_booking_id: bookingId,
          booking_action: "start",
        });
        await farmer.client.rpc("transition_booking_status", {
          target_booking_id: bookingId,
          booking_action: "complete",
        });

        const closedSend = await farmer.client.rpc("send_chat_message", {
          target_conversation_id: conversationId,
          message_body: "Should reject on completed booking",
        });
        expect(closedSend.error).not.toBeNull();

        // Append-only audit logs must block UPDATE and DELETE even as admin
        const { data: logs, error: auditReadErr } = await admin.client.rpc(
          "admin_list_audit_logs",
          { limit_count: 5 }
        );
        expect(auditReadErr).toBeNull();
        expect((logs ?? []).length).toBeGreaterThan(0);

        const firstLogId = logs![0].id;
        const updateAudit = await admin.client
          .from("admin_audit_logs")
          .update({ reason: "Tampered" } as never)
          .eq("id", firstLogId);
        expect(updateAudit.error).not.toBeNull();

        const deleteAudit = await admin.client
          .from("admin_audit_logs")
          .delete()
          .eq("id", firstLogId);
        expect(deleteAudit.error).not.toBeNull();

        expect(extractNonSecretErrorCode(deleteAudit.error)).not.toBe("");

        // Service-role trigger mutation-protection checks (protect_chat_report_evidence + prevent_admin_audit_mutation)
        const serviceEvidenceTamper = await serviceClient
          .from("chat_reports")
          .update({ evidence_snapshot: { tampered: true } } as never)
          .eq("id", reportId!);
        expect(serviceEvidenceTamper.error).not.toBeNull();

        const serviceAuditTamper = await serviceClient
          .from("admin_audit_logs")
          .update({ reason: "Service-role tamper" } as never)
          .eq("id", firstLogId);
        expect(serviceAuditTamper.error).not.toBeNull();
      },
      45_000
    );

    it(
      "prevents work_posts/work_applications RLS recursion (42P17) while enforcing owner, accepted-worker, and unauthorized access rules",
      async () => {
        const workPostId = await createIsolatedWorkPost("RLS Non-Recursion");

        const accApp = await labour.client.rpc("apply_for_work_post", {
          target_post_id: workPostId,
          applicant_note: "Accepted staging check",
        });
        const pendApp = await secondLabour.client.rpc("apply_for_work_post", {
          target_post_id: workPostId,
          applicant_note: "Pending staging check",
        });
        expect(accApp.error).toBeNull();
        expect(pendApp.error).toBeNull();

        const decision = await farmer.client.rpc("decide_work_application", {
          target_application_id: accApp.data!.id,
          next_status: "accepted",
        });
        expect(decision.error).toBeNull();

        // Owner farmer can SELECT & UPDATE work_posts and SELECT work_applications without 42P17
        const ownerPostUpdate = await farmer.client
          .from("work_posts")
          .update({ title: `${runTag} RLS Non-Recursion Updated` })
          .eq("id", workPostId)
          .select("id, title")
          .single();
        expect(ownerPostUpdate.error).toBeNull();
        expect(ownerPostUpdate.data?.title).toBe(
          `${runTag} RLS Non-Recursion Updated`
        );

        const ownerApps = await farmer.client
          .from("work_applications")
          .select("id, status")
          .eq("work_post_id", workPostId);
        expect(ownerApps.error).toBeNull();
        expect(ownerApps.data ?? []).toHaveLength(2);

        // Accepted labour does not see direct work_posts row until share_exact_location = true
        const accBeforeShare = await labour.client
          .from("work_posts")
          .select("id")
          .eq("id", workPostId);
        expect(accBeforeShare.error).toBeNull();
        expect(accBeforeShare.data ?? []).toHaveLength(0);

        const shareToggle = await farmer.client
          .from("work_posts")
          .update({ share_exact_location: true })
          .eq("id", workPostId);
        expect(shareToggle.error).toBeNull();

        const accAfterShare = await labour.client
          .from("work_posts")
          .select("id")
          .eq("id", workPostId);
        expect(accAfterShare.error).toBeNull();
        expect(accAfterShare.data ?? []).toHaveLength(1);

        // Accepted labour cannot update farmer's work_post
        const accUpdateAttempt = await labour.client
          .from("work_posts")
          .update({ title: "Unauthorized Worker Update" })
          .eq("id", workPostId)
          .select("id");
        expect(accUpdateAttempt.data ?? []).toHaveLength(0);

        // Pending labour remains blocked from work_posts even when share_exact_location = true
        const pendPostSelect = await secondLabour.client
          .from("work_posts")
          .select("id")
          .eq("id", workPostId);
        expect(pendPostSelect.error).toBeNull();
        expect(pendPostSelect.data ?? []).toHaveLength(0);

        // Accepted labour sees only their own application row in work_applications
        const accOwnApps = await labour.client
          .from("work_applications")
          .select("id")
          .eq("work_post_id", workPostId);
        expect(accOwnApps.error).toBeNull();
        expect(accOwnApps.data ?? []).toHaveLength(1);

        // Unrelated vehicle owner cannot select work_posts or read applications
        const unrelatedPostSel = await owner.client
          .from("work_posts")
          .select("id")
          .eq("id", workPostId);
        expect(unrelatedPostSel.error).toBeNull();
        expect(unrelatedPostSel.data ?? []).toHaveLength(0);

        const unrelatedAppsSel = await owner.client
          .from("work_applications")
          .select("id")
          .eq("work_post_id", workPostId);
        expect(unrelatedAppsSel.error).toBeNull();
        expect(unrelatedAppsSel.data ?? []).toHaveLength(0);

        // Admin can inspect work_posts and work_applications cleanly without recursion
        const adminPostSel = await admin.client
          .from("work_posts")
          .select("id")
          .eq("id", workPostId);
        expect(adminPostSel.error).toBeNull();
        expect(adminPostSel.data ?? []).toHaveLength(1);

        const adminAppsSel = await admin.client
          .from("work_applications")
          .select("id")
          .eq("work_post_id", workPostId);
        expect(adminAppsSel.error).toBeNull();
        expect(adminAppsSel.data ?? []).toHaveLength(2);
      },
      30_000
    );
  }
);
