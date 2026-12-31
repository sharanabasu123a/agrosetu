-- Rollback-only PostgreSQL security verification for Agro Setu Migrations 0001-0010.
-- Realistic Supabase PostgREST simulation: sets BOTH `request.jwt.claims` JSON and
-- individual `request.jwt.claim.*` GUCs + `SET LOCAL ROLE`.
-- Tests:
--   1. pg_proc.prosecdef = false for protect_profile_privileged_columns, validate_work_post_write,
--      protect_vehicle_privileged_columns, and protect_vehicle_doc_review_fields.
--   2. Farmer & Vehicle Owner (`authenticated`): allowed on own safe fields, blocked (`42501`) on
--      privileged column tampering, accepted_workers_count tampering, spoofed INSERT review fields,
--      and GUC claim spoofing.
--   3. Admin, service_role, and postgres privileged column updates.
--   4. Complete 58/58 SECURITY DEFINER Function ACL Matrix (10 Class A, 32 Class B, 16 Class C)
--      plus dynamic pg_proc exhaustiveness check via has_function_privilege() and aclexplode(proacl).
--   5. Helper search_path = public pins (`set_updated_at`, `build_work_terms_snapshot`, `mask_phone_number`).
--   6. Auth trigger integrity after ACL revocation (`handle_new_user`, `sync_user_contact_from_auth`),
--      including rejection of spoofed signup role `admin` and phone/email sync on auth.users UPDATE.
--   7. Authorized work -> application -> booking -> chat -> report workflow, inline RLS, AND
--      membership oracle closure (ACL denial for `authenticated` + internal SQLSTATE 42501 rejection
--      on cross-user target_user_id in owner context with authenticated JWT claims).
--   8. Complete `anon` PostgreSQL role execution denials across all 58 functions + NULL auth.uid() guard.
--   9. `get_safe_profile_location` own vs active counterpart vs unrelated user (0 rows).
--  10. Suspended-account protection (`is_active = false`) blocking stale JWTs in
--      `get_safe_profile_location`, `decide_work_application`, `create_booking_from_application`,
--      and `withdraw_work_application`.
--  11. All 16 Admin RPCs: non-admin rejection (16/16), suspended-admin rejection (16/16),
--      AND active-admin success with result/state-transition verification (16/16).
--  12. Trigger integrity for protected chat report evidence (`protect_chat_report_evidence`) and
--      append-only audit logs (`prevent_admin_audit_mutation`) under authenticated, admin, service_role,
--      and postgres owner contexts.
-- Wrapped strictly in BEGIN ... ROLLBACK with zero persistent writes.

begin;

do $$
declare
  v_fn text;
  v_sig text;
  v_is_definer boolean;
  v_has_public_exec boolean;
  v_has_search_path boolean;
  v_missing_definer text;
  v_farmer_id uuid := '11111111-1111-4111-8111-111111111101';
  v_owner_id uuid := '11111111-1111-4111-8111-111111111102';
  v_admin_id uuid := '11111111-1111-4111-8111-111111111103';
  v_labour_id uuid := '11111111-1111-4111-8111-111111111104';
  v_other_farmer_id uuid := '11111111-1111-4111-8111-111111111105';
  v_spoof_admin_signup_id uuid := '11111111-1111-4111-8111-111111111106';
  v_post_id uuid := '22222222-2222-4222-8222-222222222201';
  v_vehicle_id uuid := '22222222-2222-4222-8222-222222222202';
  v_vehicle_id_2 uuid := '22222222-2222-4222-8222-222222222212';
  v_doc_id uuid := '22222222-2222-4222-8222-222222222203';
  v_doc_id_2 uuid := '22222222-2222-4222-8222-222222222213';
  v_doc_status public.vehicle_doc_review_status;
  v_app_id uuid;
  v_booking_id uuid;
  v_veh_booking_id uuid;
  v_conv_id uuid;
  v_msg_id uuid;
  v_report_id uuid;
  v_verif_req_id uuid;
  v_alert_id uuid;
  v_audit_id uuid;
  v_dummy_id uuid := '99999999-9999-4999-8999-999999999999';
  v_role_check public.user_role;
  v_email_check text;
  v_phone_check text;
  v_verified_check boolean;
  v_veh_verified_check boolean;
  v_wb_status public.booking_status;
  v_vb_status public.vehicle_booking_status;
  v_loc_count integer;
  v_msg_count bigint;
  v_cnt bigint;
  v_scan_cnt integer;
  v_rescan_cnt integer;
  v_admin_summary jsonb;
  v_dispute_res jsonb;
  v_susp_prof public.profiles;
  v_verif_rec public.verification_requests;
  v_doc_rec public.vehicle_private_documents;
  v_report_rec public.chat_reports;
  v_alert_rec public.fraud_alerts;
  v_oracle_result boolean;
  v_definer_count integer;
  v_class_a_sigs text[] := array[
    'public.handle_new_user()',
    'public.sync_user_contact_from_auth()',
    'public.protect_chat_report_evidence()',
    'public.prevent_admin_audit_mutation()',
    'public.emit_booking_notification(uuid, uuid, uuid, uuid, text, text, text, text)',
    'public.emit_chat_notification(uuid, uuid, uuid, uuid, uuid, text, text, text)',
    'public.emit_vehicle_booking_notification(uuid, uuid, uuid, uuid, text, text, text, text)',
    'public.emit_admin_user_notification(uuid, uuid, text, text, text, text)',
    'public.append_admin_audit_log(uuid, text, text, uuid, uuid, text, text, jsonb)',
    'public.is_conversation_participant(uuid, uuid)'
  ];
  v_class_b_sigs text[] := array[
    'public.apply_for_work_post(uuid, text, numeric)',
    'public.block_chat_user(uuid, text)',
    'public.create_booking_from_application(uuid, text, uuid, integer, text)',
    'public.current_user_is_admin()',
    'public.decide_work_application(uuid, public.work_application_status, text)',
    'public.get_applications_for_work_post(uuid)',
    'public.get_booking_detail(uuid)',
    'public.get_conversation_detail(uuid)',
    'public.get_conversation_messages(uuid, timestamptz, integer)',
    'public.get_my_bookings(text)',
    'public.get_my_conversations()',
    'public.get_my_labour_applications()',
    'public.get_my_vehicle_bookings(text)',
    'public.get_or_create_booking_conversation(uuid)',
    'public.get_or_create_vehicle_booking_conversation(uuid)',
    'public.get_safe_profile_location(uuid)',
    'public.get_vehicle_booking_detail(uuid)',
    'public.get_vehicle_detail(uuid)',
    'public.get_work_post_detail(uuid)',
    'public.mark_conversation_read(uuid, uuid)',
    'public.mark_notification_read(uuid)',
    'public.report_chat_content(uuid, public.chat_report_reason, text, uuid)',
    'public.request_vehicle_booking(uuid, timestamptz, timestamptz, numeric, text)',
    'public.search_nearby_labour(double precision, double precision, double precision, text[], text, boolean, text, text, text, text, integer, integer)',
    'public.search_nearby_vehicles(double precision, double precision, double precision, public.vehicle_category[], text, text, boolean, text, text, text, text, integer, integer)',
    'public.search_nearby_work_posts(double precision, double precision, double precision, text[], public.work_wage_type, integer, integer)',
    'public.send_chat_message(uuid, text, jsonb, text)',
    'public.submit_user_verification_request(text, text[])',
    'public.transition_booking_status(uuid, text, text, public.booking_status)',
    'public.transition_vehicle_booking_status(uuid, text, text, public.vehicle_booking_status)',
    'public.unblock_chat_user(uuid)',
    'public.withdraw_work_application(uuid)'
  ];
  v_class_c_sigs text[] := array[
    'public.get_admin_dashboard_summary()',
    'public.admin_list_users(text, text, text, integer, integer)',
    'public.admin_set_user_suspension(uuid, boolean, text)',
    'public.admin_list_verification_requests(text, integer, integer)',
    'public.admin_review_verification(uuid, public.verification_request_status, text, text)',
    'public.admin_list_vehicle_documents(text, integer, integer)',
    'public.admin_log_vehicle_document_access(uuid)',
    'public.admin_review_vehicle_document(uuid, public.vehicle_doc_review_status, text)',
    'public.admin_list_chat_reports(text, integer, integer)',
    'public.admin_moderate_chat_report(uuid, public.chat_report_status, text, text)',
    'public.admin_list_booking_disputes(text, integer, integer)',
    'public.admin_resolve_booking_dispute(text, uuid, text, text)',
    'public.admin_scan_fraud_alerts()',
    'public.admin_list_fraud_alerts(text, integer, integer)',
    'public.admin_review_fraud_alert(uuid, public.fraud_alert_status, text)',
    'public.admin_list_audit_logs(text, integer, integer)'
  ];
  v_all_matrix_sigs text[];
begin
  -- ===========================================================================
  -- 1. Verify all 4 column/transition triggers are SECURITY INVOKER (prosecdef = false)
  -- ===========================================================================
  foreach v_fn in array array[
    'protect_profile_privileged_columns',
    'validate_work_post_write',
    'protect_vehicle_privileged_columns',
    'protect_vehicle_doc_review_fields'
  ] loop
    select p.prosecdef into v_is_definer
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = v_fn;

    if v_is_definer is distinct from false then
      raise exception 'Security regression: % must be SECURITY INVOKER (prosecdef = false)', v_fn;
    end if;
  end loop;

  -- Seed core test users/entities inside rollback transaction
  insert into auth.users (id, email)
  values (v_farmer_id, 'sqltest-farmer@staging.agrosetu.test'),
         (v_owner_id, 'sqltest-owner@staging.agrosetu.test'),
         (v_admin_id, 'sqltest-admin@staging.agrosetu.test')
  on conflict (id) do nothing;

  insert into public.profiles (id, role, full_name, email, phone, latitude, longitude, state, district, taluk, village)
  values
    (v_farmer_id, 'farmer', 'SQL Test Farmer', 'sqltest-farmer@staging.agrosetu.test', '+919876543201', 12.52, 76.89, 'Karnataka', 'Mandya', 'Mandya', 'Kirangoor'),
    (v_owner_id, 'vehicle_owner', 'SQL Test Owner', 'sqltest-owner@staging.agrosetu.test', '+919876543202', 12.55, 76.92, 'Karnataka', 'Mandya', 'Mandya', 'Guttalu'),
    (v_admin_id, 'admin', 'SQL Test Admin', 'sqltest-admin@staging.agrosetu.test', null, null, null, null, null, null, null)
  on conflict (id) do update
  set role = excluded.role,
      role_verified = (excluded.role = 'admin'),
      is_active = true,
      phone = excluded.phone,
      latitude = excluded.latitude,
      longitude = excluded.longitude,
      state = excluded.state,
      district = excluded.district,
      taluk = excluded.taluk,
      village = excluded.village;

  insert into public.work_posts (
    id, farmer_id, title, description, work_category, required_workers,
    start_date, expected_duration_value, expected_duration_unit, wage_type, wage_amount,
    latitude, longitude, status
  )
  values (
    v_post_id, v_farmer_id, 'SQL Test Harvest', 'Security trigger test work post details',
    'harvesting', 2, current_date + 2, 2, 'days', 'daily', 600, 12.52, 76.89, 'published'
  )
  on conflict (id) do nothing;

  insert into public.vehicles (
    id, owner_id, category, title, brand, model, description,
    manufacturing_year, rental_rate_amount, listing_status, availability_status, latitude, longitude
  )
  values
    (
      v_vehicle_id, v_owner_id, 'tractor', 'SQL Test Tractor', 'Mahindra', '575 DI',
      'Security trigger test tractor listing', 2023, 800, 'active', 'available', 12.55, 76.92
    ),
    (
      v_vehicle_id_2, v_owner_id, 'tractor', 'SQL Duplicate RC Tractor', 'Swaraj', '744 FE',
      'Second tractor sharing RC number to trigger fraud scan rule 4 cleanly', 2022, 750, 'active', 'available', 12.55, 76.92
    )
  on conflict (id) do nothing;

  -- ===========================================================================
  -- 2. SECURITY INVOKER trigger guard tests (Farmer & Vehicle Owner)
  -- ===========================================================================
  perform set_config('request.jwt.claims', json_build_object('sub', v_farmer_id, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', v_farmer_id::text, true);
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  execute 'set local role authenticated';

  update public.profiles set full_name = 'Updated Farmer Name' where id = v_farmer_id;
  update public.work_posts set title = 'Updated Harvest Title' where id = v_post_id;

  begin
    update public.profiles set role = 'admin' where id = v_farmer_id;
    raise exception 'FAIL: authenticated user altered role';
  exception when insufficient_privilege then null;
  end;

  begin
    update public.profiles set role_verified = true where id = v_farmer_id;
    raise exception 'FAIL: authenticated user altered role_verified';
  exception when insufficient_privilege then null;
  end;

  begin
    update public.work_posts set accepted_workers_count = 1 where id = v_post_id;
    raise exception 'FAIL: farmer altered accepted_workers_count directly';
  exception when insufficient_privilege then null;
  end;

  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', v_owner_id, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', v_owner_id::text, true);
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  execute 'set local role authenticated';

  update public.vehicles set title = 'Updated Tractor Name' where id = v_vehicle_id;

  begin
    update public.vehicles set registration_verified = true where id = v_vehicle_id;
    raise exception 'FAIL: vehicle owner altered registration_verified';
  exception when insufficient_privilege then null;
  end;

  perform set_config('request.jwt.claims', json_build_object('sub', v_owner_id, 'role', 'service_role')::text, true);
  perform set_config('request.jwt.claim.role', 'service_role', true);
  begin
    update public.vehicles set registration_verified = true where id = v_vehicle_id;
    raise exception 'FAIL: GUC claim spoof bypassed SECURITY INVOKER trigger';
  exception when insufficient_privilege then null;
  end;

  perform set_config('request.jwt.claims', json_build_object('sub', v_owner_id, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  insert into public.vehicle_private_documents (
    id, vehicle_id, owner_id, document_type, registration_number, storage_path, mime_type, file_size_bytes, review_status
  )
  values
    (
      v_doc_id, v_vehicle_id, v_owner_id, 'rc', 'KA11TEST9999', v_owner_id::text || '/spoof-rc.png',
      'image/png', 1024, 'approved'
    ),
    (
      v_doc_id_2, v_vehicle_id_2, v_owner_id, 'rc', 'KA11TEST9999', v_owner_id::text || '/dup-rc-2.png',
      'image/png', 1024, 'approved'
    );

  select review_status into v_doc_status
  from public.vehicle_private_documents
  where id = v_doc_id;
  if v_doc_status <> 'pending' then
    raise exception 'FAIL: spoofed INSERT review_status persisted as %', v_doc_status;
  end if;

  -- ===========================================================================
  -- 3. Admin, service_role, and postgres privileged updates
  -- ===========================================================================
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', v_admin_id, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', v_admin_id::text, true);
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  execute 'set local role authenticated';

  update public.vehicles set registration_verified = true where id = v_vehicle_id;
  update public.vehicles set registration_verified = false where id = v_vehicle_id;

  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('role', 'service_role')::text, true);
  perform set_config('request.jwt.claim.role', 'service_role', true);
  execute 'set local role service_role';

  update public.profiles set role = 'labour', role_verified = true where id = v_farmer_id;

  execute 'reset role';
  update public.profiles set role = 'farmer', role_verified = false where id = v_farmer_id;

  -- ===========================================================================
  -- 4. Complete 58/58 SECURITY DEFINER Function ACL Matrix
  --    - Class A (10): PUBLIC, anon, authenticated ALL denied
  --    - Class B (32): PUBLIC, anon denied; authenticated retains EXECUTE
  --    - Class C (16): PUBLIC, anon denied; authenticated retains EXECUTE
  --    - Exhaustiveness: zero untested SECURITY DEFINER functions in public
  -- ===========================================================================
  if array_length(v_class_a_sigs, 1) <> 10
     or array_length(v_class_b_sigs, 1) <> 32
     or array_length(v_class_c_sigs, 1) <> 16 then
    raise exception 'FAIL: ACL matrix counts mismatch (expected 10/32/16, got %/%/%)',
      array_length(v_class_a_sigs, 1), array_length(v_class_b_sigs, 1), array_length(v_class_c_sigs, 1);
  end if;

  v_all_matrix_sigs := v_class_a_sigs || v_class_b_sigs || v_class_c_sigs;

  select count(*) into v_definer_count
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.prosecdef = true;

  if v_definer_count <> 58 then
    raise exception 'FAIL: expected 58 public SECURITY DEFINER functions, found %', v_definer_count;
  end if;

  select p.oid::regprocedure::text
  into v_missing_definer
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
    and p.prosecdef = true
    and not exists (
      select 1
      from unnest(v_all_matrix_sigs) as listed(sig)
      where listed.sig::regprocedure = p.oid
    )
  limit 1;

  if v_missing_definer is not null then
    raise exception 'FAIL: SECURITY DEFINER function missing from 58/58 ACL matrix: %', v_missing_definer;
  end if;

  -- Class A (10): PUBLIC, anon, and authenticated MUST all be denied direct EXECUTE
  foreach v_sig in array v_class_a_sigs loop
    select p.prosecdef into v_is_definer
    from pg_proc p
    where p.oid = v_sig::regprocedure;

    if v_is_definer is distinct from true then
      raise exception 'Security regression: Class A % must be SECURITY DEFINER', v_sig;
    end if;

    if has_function_privilege('anon', v_sig, 'execute') is distinct from false then
      raise exception 'Security regression: Class A anon must NOT have EXECUTE on %', v_sig;
    end if;

    if has_function_privilege('authenticated', v_sig, 'execute') is distinct from false then
      raise exception 'Security regression: Class A authenticated must NOT have EXECUTE on %', v_sig;
    end if;

    select exists (
      select 1
      from pg_proc p
      cross join lateral aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
      where p.oid = v_sig::regprocedure
        and a.grantee = 0
        and a.privilege_type = 'EXECUTE'
    )
    into v_has_public_exec;

    if v_has_public_exec then
      raise exception 'Security regression: Class A PUBLIC must NOT have EXECUTE on %', v_sig;
    end if;
  end loop;

  -- Class B (32) + Class C (16): PUBLIC and anon MUST be denied; authenticated MUST retain EXECUTE
  foreach v_sig in array (v_class_b_sigs || v_class_c_sigs) loop
    select p.prosecdef into v_is_definer
    from pg_proc p
    where p.oid = v_sig::regprocedure;

    if v_is_definer is distinct from true then
      raise exception 'Security regression: Class B/C % must be SECURITY DEFINER', v_sig;
    end if;

    if has_function_privilege('anon', v_sig, 'execute') is distinct from false then
      raise exception 'Security regression: Class B/C anon must NOT have EXECUTE on %', v_sig;
    end if;

    select exists (
      select 1
      from pg_proc p
      cross join lateral aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
      where p.oid = v_sig::regprocedure
        and a.grantee = 0
        and a.privilege_type = 'EXECUTE'
    )
    into v_has_public_exec;

    if v_has_public_exec then
      raise exception 'Security regression: Class B/C PUBLIC must NOT have EXECUTE on %', v_sig;
    end if;

    if has_function_privilege('authenticated', v_sig, 'execute') is distinct from true then
      raise exception 'Security regression: Class B/C authenticated MUST retain EXECUTE on %', v_sig;
    end if;
  end loop;

  -- ===========================================================================
  -- 5. Helper functions pin search_path = public and deny anon execution
  -- ===========================================================================
  foreach v_sig in array array[
    'public.set_updated_at()',
    'public.build_work_terms_snapshot(boolean, boolean, text, text)',
    'public.mask_phone_number(text)'
  ] loop
    select exists (
      select 1
      from pg_proc p
      where p.oid = v_sig::regprocedure
        and 'search_path=public' = any(coalesce(p.proconfig, '{}'::text[]))
    )
    into v_has_search_path;

    if not v_has_search_path then
      raise exception 'Security regression: % must pin search_path = public', v_sig;
    end if;
  end loop;

  if has_function_privilege('anon', 'public.build_work_terms_snapshot(boolean, boolean, text, text)', 'execute')
     or has_function_privilege('anon', 'public.mask_phone_number(text)', 'execute') then
    raise exception 'Security regression: anon must NOT execute internal helper functions';
  end if;

  -- ===========================================================================
  -- 6. Auth Trigger Integrity after ACL revocation
  --    Verifies handle_new_user() & sync_user_contact_from_auth() still fire,
  --    email + phone sync cleanly, and spoofed role = 'admin' is rejected.
  -- ===========================================================================
  begin
    insert into auth.users (id, email, raw_user_meta_data)
    values (
      v_spoof_admin_signup_id,
      'sqltest-spoof-admin@staging.agrosetu.test',
      jsonb_build_object('role', 'admin', 'full_name', 'Spoofed Signup Admin')
    );
    raise exception 'FAIL: handle_new_user() allowed self-signup with role = admin';
  exception when data_exception then null;
  end;

  insert into auth.users (id, email, raw_user_meta_data)
  values (
    v_labour_id,
    'sqltest-labour@staging.agrosetu.test',
    jsonb_build_object('role', 'labour', 'full_name', 'SQL Test Labour', 'district', 'Mandya')
  );

  select role into v_role_check from public.profiles where id = v_labour_id;
  if v_role_check is distinct from 'labour' then
    raise exception 'FAIL: handle_new_user() trigger did not populate labour profile after ACL revoke';
  end if;

  update auth.users
  set email = 'sqltest-labour-updated@staging.agrosetu.test',
      phone = '+919876543210'
  where id = v_labour_id;

  select email, phone into v_email_check, v_phone_check
  from public.profiles where id = v_labour_id;
  if v_email_check is distinct from 'sqltest-labour-updated@staging.agrosetu.test' then
    raise exception 'FAIL: sync_user_contact_from_auth() trigger did not sync updated email';
  end if;
  if v_phone_check is distinct from '+919876543210' then
    raise exception 'FAIL: sync_user_contact_from_auth() trigger did not sync updated phone';
  end if;

  insert into auth.users (id, email, raw_user_meta_data)
  values (
    v_other_farmer_id,
    'sqltest-other-farmer@staging.agrosetu.test',
    jsonb_build_object('role', 'farmer', 'full_name', 'Other Farmer')
  );

  update public.profiles
  set latitude = 12.53, longitude = 76.90, state = 'Karnataka', district = 'Mandya', taluk = 'Mandya'
  where id in (v_labour_id, v_other_farmer_id);

  -- ===========================================================================
  -- 7. Authorized application -> booking -> chat -> report workflow &
  --    Membership Oracle Closure (ACL denial + owner-context SQLSTATE 42501 check)
  -- ===========================================================================
  perform set_config('request.jwt.claims', json_build_object('sub', v_labour_id, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', v_labour_id::text, true);
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  execute 'set local role authenticated';

  select (public.apply_for_work_post(v_post_id, 'Available for harvest', null)).id into v_app_id;
  select (public.submit_user_verification_request('Aadhaar proof submitted', array[v_labour_id::text || '/id.pdf'])).id into v_verif_req_id;

  select role_verified into v_verified_check from public.profiles where id = v_labour_id;
  if v_verified_check is distinct from false then
    raise exception 'FAIL: verification submission prematurely verified labourer profile';
  end if;

  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', v_farmer_id, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', v_farmer_id::text, true);
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  execute 'set local role authenticated';

  perform public.decide_work_application(v_app_id, 'accepted', 'Confirmed in SQL test');

  select id into v_booking_id
  from public.work_bookings
  where application_id = v_app_id;

  if v_booking_id is null then
    raise exception 'FAIL: decide_work_application did not create booking';
  end if;

  -- Also seed a vehicle booking lifecycle (pending -> accept -> confirm -> dispute) for Phase 8 dispute tests
  select (public.request_vehicle_booking(
    v_vehicle_id,
    timezone('utc', now()) + interval '2 days',
    timezone('utc', now()) + interval '2 days 4 hours',
    800,
    'SQL test rental booking'
  )).id into v_veh_booking_id;

  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', v_owner_id, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', v_owner_id::text, true);
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  execute 'set local role authenticated';

  perform public.transition_vehicle_booking_status(v_veh_booking_id, 'accept', null, 'pending');

  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', v_farmer_id, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', v_farmer_id::text, true);
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  execute 'set local role authenticated';

  perform public.transition_vehicle_booking_status(v_veh_booking_id, 'confirm', null, 'accepted');
  perform public.transition_vehicle_booking_status(v_veh_booking_id, 'dispute', 'Hydraulic attachment issue in SQL test', 'confirmed');

  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', v_labour_id, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', v_labour_id::text, true);
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  execute 'set local role authenticated';

  perform public.transition_booking_status(v_booking_id, 'confirm', null, 'pending_confirmation');

  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', v_farmer_id, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', v_farmer_id::text, true);
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  execute 'set local role authenticated';

  select (public.get_or_create_booking_conversation(v_booking_id)).id into v_conv_id;
  select (public.send_chat_message(v_conv_id, 'Security test chat message', '[]'::jsonb, 'sqltest-msg-01')).id into v_msg_id;
  perform public.mark_conversation_read(v_conv_id, v_msg_id);

  -- Inline RLS preserves participant message reads & read receipt writes
  select count(*) into v_msg_count from public.chat_messages where id = v_msg_id;
  if v_msg_count <> 1 then
    raise exception 'FAIL: authorized farmer could not read conversation message via inline RLS';
  end if;

  -- Membership Oracle Part A: Direct authenticated RPC invocation MUST be denied by ACL
  begin
    perform public.is_conversation_participant(v_conv_id, v_labour_id);
    raise exception 'FAIL: authenticated user called is_conversation_participant directly';
  exception when insufficient_privilege then null;
  end;

  -- Membership Oracle Part B: Controlled owner context with authenticated JWT claims
  -- verifies self returns true while a different target_user_id raises SQLSTATE 42501.
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', v_farmer_id, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', v_farmer_id::text, true);
  perform set_config('request.jwt.claim.role', 'authenticated', true);

  v_oracle_result := public.is_conversation_participant(v_conv_id, v_farmer_id);
  if v_oracle_result is distinct from true then
    raise exception 'FAIL: internal is_conversation_participant(conv, self) did not return true';
  end if;

  begin
    perform public.is_conversation_participant(v_conv_id, v_labour_id);
    raise exception 'FAIL: internal is_conversation_participant oracle allowed cross-user check for non-admin';
  exception when sqlstate '42501' then null;
  end;

  -- Owner context with active admin JWT claims IS allowed to verify participant membership
  perform set_config('request.jwt.claims', json_build_object('sub', v_admin_id, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', v_admin_id::text, true);
  v_oracle_result := public.is_conversation_participant(v_conv_id, v_labour_id);
  if v_oracle_result is distinct from true then
    raise exception 'FAIL: active admin internal is_conversation_participant check failed';
  end if;

  -- Labourer reads message, submits chat report (captures evidence_snapshot), then farmer raises work dispute
  perform set_config('request.jwt.claims', json_build_object('sub', v_labour_id, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', v_labour_id::text, true);
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  execute 'set local role authenticated';

  select count(*) into v_msg_count from public.chat_messages where id = v_msg_id;
  if v_msg_count <> 1 then
    raise exception 'FAIL: authorized labourer could not read conversation message via inline RLS';
  end if;

  select id into v_report_id
  from public.report_chat_content(v_conv_id, 'spam', 'Testing immutable evidence snapshot guard', v_msg_id);

  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', v_farmer_id, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', v_farmer_id::text, true);
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  execute 'set local role authenticated';

  perform public.transition_booking_status(v_booking_id, 'dispute', 'Work schedule disagreement in SQL test', 'confirmed');

  -- Unrelated user (v_owner_id) sees zero messages & cannot insert read receipts
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', v_owner_id, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', v_owner_id::text, true);
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  execute 'set local role authenticated';

  select count(*) into v_msg_count from public.chat_messages where id = v_msg_id;
  if v_msg_count <> 0 then
    raise exception 'FAIL: unrelated user read private chat_messages';
  end if;

  begin
    insert into public.chat_message_reads (conversation_id, user_id, last_read_message_id)
    values (v_conv_id, v_owner_id, v_msg_id);
    raise exception 'FAIL: unrelated user inserted read receipt';
  exception when insufficient_privilege then null;
  end;

  -- ===========================================================================
  -- 8. Direct `anon` role & NULL auth.uid() execution denials across ALL 58 functions
  -- ===========================================================================
  execute 'reset role';
  perform set_config('request.jwt.claims', '{}', true);
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.jwt.claim.role', '', true);

  v_oracle_result := public.is_conversation_participant(v_conv_id, v_farmer_id);
  if v_oracle_result is distinct from false then
    raise exception 'FAIL: is_conversation_participant returned non-false when auth.uid() is null';
  end if;

  begin
    perform * from public.get_safe_profile_location(v_farmer_id);
    raise exception 'FAIL: get_safe_profile_location allowed null auth.uid()';
  exception when insufficient_privilege then null;
  end;

  execute 'set local role anon';
  -- Class A (10)
  begin perform public.handle_new_user(); raise exception 'FAIL'; exception when insufficient_privilege then null; end;
  begin perform public.sync_user_contact_from_auth(); raise exception 'FAIL'; exception when insufficient_privilege then null; end;
  begin perform public.protect_chat_report_evidence(); raise exception 'FAIL'; exception when insufficient_privilege then null; end;
  begin perform public.prevent_admin_audit_mutation(); raise exception 'FAIL'; exception when insufficient_privilege then null; end;
  begin perform public.emit_booking_notification(v_farmer_id, v_farmer_id, v_booking_id, v_post_id, 't', 't', 't', 'k'); raise exception 'FAIL'; exception when insufficient_privilege then null; end;
  begin perform public.emit_chat_notification(v_farmer_id, v_farmer_id, v_conv_id, v_booking_id, v_post_id, 't', 't', 'k'); raise exception 'FAIL'; exception when insufficient_privilege then null; end;
  begin perform public.emit_vehicle_booking_notification(v_farmer_id, v_farmer_id, v_veh_booking_id, v_vehicle_id, 't', 't', 't', 'k'); raise exception 'FAIL'; exception when insufficient_privilege then null; end;
  begin perform public.emit_admin_user_notification(v_farmer_id, v_admin_id, 't', 't', 't', 'k'); raise exception 'FAIL'; exception when insufficient_privilege then null; end;
  begin perform public.append_admin_audit_log(v_admin_id, 'fraud_scan_run', 'system', null::uuid, null::uuid, null::text, null::text, '{}'::jsonb); raise exception 'FAIL'; exception when insufficient_privilege then null; end;
  begin perform public.is_conversation_participant(v_conv_id, v_farmer_id); raise exception 'FAIL'; exception when insufficient_privilege then null; end;

  -- Class B (32)
  begin perform public.apply_for_work_post(v_post_id, null::text, null::numeric); raise exception 'FAIL'; exception when insufficient_privilege then null; end;
  begin perform public.block_chat_user(v_conv_id, null::text); raise exception 'FAIL'; exception when insufficient_privilege then null; end;
  begin perform public.create_booking_from_application(v_app_id, null::text, null::uuid, 1, null::text); raise exception 'FAIL'; exception when insufficient_privilege then null; end;
  begin perform public.current_user_is_admin(); raise exception 'FAIL'; exception when insufficient_privilege then null; end;
  begin perform public.decide_work_application(v_app_id, 'rejected'::public.work_application_status, null::text); raise exception 'FAIL'; exception when insufficient_privilege then null; end;
  begin perform * from public.get_applications_for_work_post(v_post_id); raise exception 'FAIL'; exception when insufficient_privilege then null; end;
  begin perform * from public.get_booking_detail(v_booking_id); raise exception 'FAIL'; exception when insufficient_privilege then null; end;
  begin perform * from public.get_conversation_detail(v_conv_id); raise exception 'FAIL'; exception when insufficient_privilege then null; end;
  begin perform * from public.get_conversation_messages(v_conv_id, null::timestamptz, 10); raise exception 'FAIL'; exception when insufficient_privilege then null; end;
  begin perform * from public.get_my_bookings(null::text); raise exception 'FAIL'; exception when insufficient_privilege then null; end;
  begin perform * from public.get_my_conversations(); raise exception 'FAIL'; exception when insufficient_privilege then null; end;
  begin perform * from public.get_my_labour_applications(); raise exception 'FAIL'; exception when insufficient_privilege then null; end;
  begin perform * from public.get_my_vehicle_bookings('all'::text); raise exception 'FAIL'; exception when insufficient_privilege then null; end;
  begin perform public.get_or_create_booking_conversation(v_booking_id); raise exception 'FAIL'; exception when insufficient_privilege then null; end;
  begin perform public.get_or_create_vehicle_booking_conversation(v_veh_booking_id); raise exception 'FAIL'; exception when insufficient_privilege then null; end;
  begin perform * from public.get_safe_profile_location(v_farmer_id); raise exception 'FAIL'; exception when insufficient_privilege then null; end;
  begin perform * from public.get_vehicle_booking_detail(v_veh_booking_id); raise exception 'FAIL'; exception when insufficient_privilege then null; end;
  begin perform * from public.get_vehicle_detail(v_vehicle_id); raise exception 'FAIL'; exception when insufficient_privilege then null; end;
  begin perform * from public.get_work_post_detail(v_post_id); raise exception 'FAIL'; exception when insufficient_privilege then null; end;
  begin perform public.mark_conversation_read(v_conv_id, null::uuid); raise exception 'FAIL'; exception when insufficient_privilege then null; end;
  begin perform public.mark_notification_read(null::uuid); raise exception 'FAIL'; exception when insufficient_privilege then null; end;
  begin perform * from public.report_chat_content(v_conv_id, 'spam'::public.chat_report_reason, 'Anon test details', null::uuid); raise exception 'FAIL'; exception when insufficient_privilege then null; end;
  begin perform public.request_vehicle_booking(v_vehicle_id, timezone('utc', now()), timezone('utc', now()) + interval '2 hours', null::numeric, null::text); raise exception 'FAIL'; exception when insufficient_privilege then null; end;
  begin perform * from public.search_nearby_labour(12.5::double precision, 76.9::double precision, 25::double precision, null::text[], null::text, false, null::text, null::text, null::text, null::text, 10, 0); raise exception 'FAIL'; exception when insufficient_privilege then null; end;
  begin perform * from public.search_nearby_vehicles(12.5::double precision, 76.9::double precision, 25::double precision, null::public.vehicle_category[], null::text, null::text, false, null::text, null::text, null::text, null::text, 10, 0); raise exception 'FAIL'; exception when insufficient_privilege then null; end;
  begin perform * from public.search_nearby_work_posts(12.5::double precision, 76.9::double precision, 25::double precision, null::text[], null::public.work_wage_type, 10, 0); raise exception 'FAIL'; exception when insufficient_privilege then null; end;
  begin perform public.send_chat_message(v_conv_id, 'anon msg', '[]'::jsonb, null::text); raise exception 'FAIL'; exception when insufficient_privilege then null; end;
  begin perform public.submit_user_verification_request(null::text, '{}'::text[]); raise exception 'FAIL'; exception when insufficient_privilege then null; end;
  begin perform public.transition_booking_status(v_booking_id, 'confirm', null::text, null::public.booking_status); raise exception 'FAIL'; exception when insufficient_privilege then null; end;
  begin perform public.transition_vehicle_booking_status(v_veh_booking_id, 'accept', null::text, null::public.vehicle_booking_status); raise exception 'FAIL'; exception when insufficient_privilege then null; end;
  begin perform public.unblock_chat_user(v_conv_id); raise exception 'FAIL'; exception when insufficient_privilege then null; end;
  begin perform public.withdraw_work_application(v_app_id); raise exception 'FAIL'; exception when insufficient_privilege then null; end;

  -- Class C (16)
  begin perform public.get_admin_dashboard_summary(); raise exception 'FAIL'; exception when insufficient_privilege then null; end;
  begin perform * from public.admin_list_users('all', 'all', null::text, 10, 0); raise exception 'FAIL'; exception when insufficient_privilege then null; end;
  begin perform public.admin_set_user_suspension(v_labour_id, false, 'Anon tamper'); raise exception 'FAIL'; exception when insufficient_privilege then null; end;
  begin perform * from public.admin_list_verification_requests('all', 10, 0); raise exception 'FAIL'; exception when insufficient_privilege then null; end;
  begin perform public.admin_review_verification(v_dummy_id, 'approved'::public.verification_request_status, null::text, null::text); raise exception 'FAIL'; exception when insufficient_privilege then null; end;
  begin perform * from public.admin_list_vehicle_documents('all', 10, 0); raise exception 'FAIL'; exception when insufficient_privilege then null; end;
  begin perform * from public.admin_log_vehicle_document_access(v_doc_id); raise exception 'FAIL'; exception when insufficient_privilege then null; end;
  begin perform public.admin_review_vehicle_document(v_doc_id, 'rejected'::public.vehicle_doc_review_status, 'Anon'); raise exception 'FAIL'; exception when insufficient_privilege then null; end;
  begin perform * from public.admin_list_chat_reports('all', 10, 0); raise exception 'FAIL'; exception when insufficient_privilege then null; end;
  begin perform public.admin_moderate_chat_report(v_report_id, 'resolved'::public.chat_report_status, 'Anon', 'none'); raise exception 'FAIL'; exception when insufficient_privilege then null; end;
  begin perform * from public.admin_list_booking_disputes('all', 10, 0); raise exception 'FAIL'; exception when insufficient_privilege then null; end;
  begin perform public.admin_resolve_booking_dispute('work', v_booking_id, 'resolve_complete', 'Anon'); raise exception 'FAIL'; exception when insufficient_privilege then null; end;
  begin perform public.admin_scan_fraud_alerts(); raise exception 'FAIL'; exception when insufficient_privilege then null; end;
  begin perform * from public.admin_list_fraud_alerts('all', 10, 0); raise exception 'FAIL'; exception when insufficient_privilege then null; end;
  begin perform public.admin_review_fraud_alert(v_dummy_id, 'dismissed_false_positive'::public.fraud_alert_status, 'Anon'); raise exception 'FAIL'; exception when insufficient_privilege then null; end;
  begin perform * from public.admin_list_audit_logs('all', 10, 0); raise exception 'FAIL'; exception when insufficient_privilege then null; end;

  -- ===========================================================================
  -- 9. get_safe_profile_location(uuid) own vs counterpart vs unrelated user
  -- ===========================================================================
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', v_farmer_id, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', v_farmer_id::text, true);
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  execute 'set local role authenticated';

  select count(*) into v_loc_count from public.get_safe_profile_location(v_farmer_id);
  if v_loc_count <> 1 then
    raise exception 'FAIL: own profile location lookup failed';
  end if;

  select count(*) into v_loc_count from public.get_safe_profile_location(v_labour_id);
  if v_loc_count <> 1 then
    raise exception 'FAIL: active booking counterpart location lookup failed';
  end if;

  select count(*) into v_loc_count from public.get_safe_profile_location(v_other_farmer_id);
  if v_loc_count <> 0 then
    raise exception 'FAIL: unrelated farmer location leaked (% rows)', v_loc_count;
  end if;

  -- Note: v_owner_id has an active ('disputed') vehicle booking with v_farmer_id,
  -- whereas v_other_farmer_id has no relationship with v_owner_id or v_labour_id.
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', v_other_farmer_id, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', v_other_farmer_id::text, true);
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  execute 'set local role authenticated';

  select count(*) into v_loc_count from public.get_safe_profile_location(v_owner_id);
  if v_loc_count <> 0 then
    raise exception 'FAIL: unrelated vehicle owner location leaked (% rows)', v_loc_count;
  end if;

  -- ===========================================================================
  -- 10. Suspended-account protection (`is_active = false`) blocks stale JWTs
  -- ===========================================================================
  execute 'reset role';
  update public.profiles set is_active = false where id = v_farmer_id;

  perform set_config('request.jwt.claims', json_build_object('sub', v_farmer_id, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', v_farmer_id::text, true);
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  execute 'set local role authenticated';

  begin
    perform * from public.get_safe_profile_location(v_farmer_id);
    raise exception 'FAIL: suspended user queried location';
  exception when insufficient_privilege then null;
  end;

  begin
    perform public.decide_work_application(v_app_id, 'rejected', 'Suspended farmer mutation');
    raise exception 'FAIL: suspended farmer called decide_work_application()';
  exception when insufficient_privilege then null;
  end;

  begin
    perform public.create_booking_from_application(v_app_id, 'Suspended farmer booking');
    raise exception 'FAIL: suspended farmer called create_booking_from_application()';
  exception when insufficient_privilege then null;
  end;

  execute 'reset role';
  update public.profiles set is_active = false where id = v_labour_id;

  perform set_config('request.jwt.claims', json_build_object('sub', v_labour_id, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', v_labour_id::text, true);
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  execute 'set local role authenticated';

  begin
    perform public.withdraw_work_application(v_app_id);
    raise exception 'FAIL: suspended worker called withdraw_work_application()';
  exception when insufficient_privilege then null;
  end;

  execute 'reset role';
  update public.profiles set is_active = true where id in (v_farmer_id, v_labour_id);

  -- ===========================================================================
  -- 11. All 16 Admin RPCs: Non-Admin (16/16), Suspended Admin (16/16),
  --     AND Active Admin Success + Result/State-Transition Verification (16/16)
  -- ===========================================================================
  -- 11a. Non-admin farmer rejected across all 16 admin RPCs
  perform set_config('request.jwt.claims', json_build_object('sub', v_farmer_id, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', v_farmer_id::text, true);
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  execute 'set local role authenticated';

  if public.current_user_is_admin() then
    raise exception 'FAIL: non-admin farmer evaluated current_user_is_admin() = true';
  end if;

  begin perform public.get_admin_dashboard_summary(); raise exception 'FAIL'; exception when insufficient_privilege then null; end;
  begin perform * from public.admin_list_users('all', 'all', null, 10, 0); raise exception 'FAIL'; exception when insufficient_privilege then null; end;
  begin perform public.admin_set_user_suspension(v_labour_id, false, 'Non-admin spoof'); raise exception 'FAIL'; exception when insufficient_privilege then null; end;
  begin perform * from public.admin_list_verification_requests('all', 10, 0); raise exception 'FAIL'; exception when insufficient_privilege then null; end;
  begin perform public.admin_review_verification(v_verif_req_id, 'approved', null, null); raise exception 'FAIL'; exception when insufficient_privilege then null; end;
  begin perform * from public.admin_list_vehicle_documents('all', 10, 0); raise exception 'FAIL'; exception when insufficient_privilege then null; end;
  begin perform * from public.admin_log_vehicle_document_access(v_doc_id); raise exception 'FAIL'; exception when insufficient_privilege then null; end;
  begin perform public.admin_review_vehicle_document(v_doc_id, 'rejected', 'Non-admin'); raise exception 'FAIL'; exception when insufficient_privilege then null; end;
  begin perform * from public.admin_list_chat_reports('all', 10, 0); raise exception 'FAIL'; exception when insufficient_privilege then null; end;
  begin perform public.admin_moderate_chat_report(v_report_id, 'resolved', 'Non-admin', 'none'); raise exception 'FAIL'; exception when insufficient_privilege then null; end;
  begin perform * from public.admin_list_booking_disputes('all', 10, 0); raise exception 'FAIL'; exception when insufficient_privilege then null; end;
  begin perform public.admin_resolve_booking_dispute('work', v_booking_id, 'resolve_complete', 'Non-admin'); raise exception 'FAIL'; exception when insufficient_privilege then null; end;
  begin perform public.admin_scan_fraud_alerts(); raise exception 'FAIL'; exception when insufficient_privilege then null; end;
  begin perform * from public.admin_list_fraud_alerts('all', 10, 0); raise exception 'FAIL'; exception when insufficient_privilege then null; end;
  begin perform public.admin_review_fraud_alert(v_dummy_id, 'dismissed_false_positive', 'Non-admin'); raise exception 'FAIL'; exception when insufficient_privilege then null; end;
  begin perform * from public.admin_list_audit_logs('all', 10, 0); raise exception 'FAIL'; exception when insufficient_privilege then null; end;

  -- 11b. Suspended admin (role = 'admin', is_active = false) rejected across all 16 admin RPCs
  execute 'reset role';
  update public.profiles set is_active = false where id = v_admin_id;

  perform set_config('request.jwt.claims', json_build_object('sub', v_admin_id, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', v_admin_id::text, true);
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  execute 'set local role authenticated';

  if public.current_user_is_admin() then
    raise exception 'FAIL: suspended admin evaluated current_user_is_admin() = true';
  end if;

  begin perform public.get_admin_dashboard_summary(); raise exception 'FAIL'; exception when insufficient_privilege then null; end;
  begin perform * from public.admin_list_users('all', 'all', null, 10, 0); raise exception 'FAIL'; exception when insufficient_privilege then null; end;
  begin perform public.admin_set_user_suspension(v_labour_id, false, 'Inactive admin'); raise exception 'FAIL'; exception when insufficient_privilege then null; end;
  begin perform * from public.admin_list_verification_requests('all', 10, 0); raise exception 'FAIL'; exception when insufficient_privilege then null; end;
  begin perform public.admin_review_verification(v_verif_req_id, 'approved', null, null); raise exception 'FAIL'; exception when insufficient_privilege then null; end;
  begin perform * from public.admin_list_vehicle_documents('all', 10, 0); raise exception 'FAIL'; exception when insufficient_privilege then null; end;
  begin perform * from public.admin_log_vehicle_document_access(v_doc_id); raise exception 'FAIL'; exception when insufficient_privilege then null; end;
  begin perform public.admin_review_vehicle_document(v_doc_id, 'rejected', 'Inactive admin'); raise exception 'FAIL'; exception when insufficient_privilege then null; end;
  begin perform * from public.admin_list_chat_reports('all', 10, 0); raise exception 'FAIL'; exception when insufficient_privilege then null; end;
  begin perform public.admin_moderate_chat_report(v_report_id, 'resolved', 'Inactive admin', 'none'); raise exception 'FAIL'; exception when insufficient_privilege then null; end;
  begin perform * from public.admin_list_booking_disputes('all', 10, 0); raise exception 'FAIL'; exception when insufficient_privilege then null; end;
  begin perform public.admin_resolve_booking_dispute('work', v_booking_id, 'resolve_complete', 'Inactive admin'); raise exception 'FAIL'; exception when insufficient_privilege then null; end;
  begin perform public.admin_scan_fraud_alerts(); raise exception 'FAIL'; exception when insufficient_privilege then null; end;
  begin perform * from public.admin_list_fraud_alerts('all', 10, 0); raise exception 'FAIL'; exception when insufficient_privilege then null; end;
  begin perform public.admin_review_fraud_alert(v_dummy_id, 'dismissed_false_positive', 'Inactive admin'); raise exception 'FAIL'; exception when insufficient_privilege then null; end;
  begin perform * from public.admin_list_audit_logs('all', 10, 0); raise exception 'FAIL'; exception when insufficient_privilege then null; end;

  -- 11c. Restored active admin succeeds across ALL 16 admin RPCs (with functional assertions)
  execute 'reset role';
  update public.profiles set is_active = true where id = v_admin_id;

  perform set_config('request.jwt.claims', json_build_object('sub', v_admin_id, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', v_admin_id::text, true);
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  execute 'set local role authenticated';

  if not public.current_user_is_admin() then
    raise exception 'FAIL: active admin evaluated current_user_is_admin() = false';
  end if;

  -- (1) get_admin_dashboard_summary
  v_admin_summary := public.get_admin_dashboard_summary();
  if v_admin_summary is null
     or coalesce((v_admin_summary->'usersByRole'->>'total')::integer, 0) < 5
     or coalesce((v_admin_summary->>'pendingVerifications')::integer, 0) < 1
     or coalesce((v_admin_summary->>'pendingVehicleDocs')::integer, 0) < 2
     or coalesce((v_admin_summary->>'openChatReports')::integer, 0) < 1
     or coalesce((v_admin_summary->>'openDisputes')::integer, 0) < 2 then
    raise exception 'FAIL: get_admin_dashboard_summary returned unexpected counts: %', v_admin_summary;
  end if;

  -- (2) admin_list_users
  select count(*) into v_cnt
  from public.admin_list_users('farmer', 'active', 'Updated Farmer Name', 20, 0) u
  where u.id = v_farmer_id and u.phone_masked like '%3201';
  if v_cnt <> 1 then
    raise exception 'FAIL: admin_list_users did not return expected masked farmer profile';
  end if;

  -- (3) admin_set_user_suspension (suspend + restore)
  v_susp_prof := public.admin_set_user_suspension(v_other_farmer_id, false, 'Active admin suspension check');
  if v_susp_prof.is_active is distinct from false or v_susp_prof.suspended_reason is null then
    raise exception 'FAIL: admin_set_user_suspension did not suspend user cleanly';
  end if;
  v_susp_prof := public.admin_set_user_suspension(v_other_farmer_id, true, 'Active admin restore check');
  if v_susp_prof.is_active is distinct from true or v_susp_prof.suspended_reason is not null then
    raise exception 'FAIL: admin_set_user_suspension did not restore user cleanly';
  end if;

  -- (4) admin_list_verification_requests
  select count(*) into v_cnt
  from public.admin_list_verification_requests('pending', 20, 0) vr
  where vr.id = v_verif_req_id;
  if v_cnt <> 1 then
    raise exception 'FAIL: admin_list_verification_requests did not return seeded verification request';
  end if;

  -- (5) admin_review_verification (needs_info -> approved -> profiles.role_verified = true)
  v_verif_rec := public.admin_review_verification(v_verif_req_id, 'needs_info', 'Please upload clearer ID scan', 'Needs clearer copy');
  if v_verif_rec.status <> 'needs_info' then
    raise exception 'FAIL: admin_review_verification did not transition to needs_info';
  end if;
  v_verif_rec := public.admin_review_verification(v_verif_req_id, 'approved', 'Identity documents verified', 'Approved by SQL test');
  select role_verified into v_verified_check from public.profiles where id = v_labour_id;
  if v_verif_rec.status <> 'approved' or v_verified_check is distinct from true then
    raise exception 'FAIL: admin_review_verification approval did not verify user profile';
  end if;

  -- (6) admin_list_vehicle_documents
  select count(*) into v_cnt
  from public.admin_list_vehicle_documents('pending', 20, 0) vd
  where vd.id in (v_doc_id, v_doc_id_2);
  if v_cnt < 2 then
    raise exception 'FAIL: admin_list_vehicle_documents did not list both pending vehicle docs';
  end if;

  -- (7) admin_log_vehicle_document_access
  select count(*) into v_cnt
  from public.admin_log_vehicle_document_access(v_doc_id) acc
  where acc.id = v_doc_id and acc.storage_path = v_owner_id::text || '/spoof-rc.png';
  if v_cnt <> 1 then
    raise exception 'FAIL: admin_log_vehicle_document_access did not return document path';
  end if;

  -- (8) admin_review_vehicle_document (approved -> registration_verified = true; rejected on duplicate)
  v_doc_rec := public.admin_review_vehicle_document(v_doc_id, 'approved', 'RC verified in SQL test');
  select registration_verified into v_veh_verified_check from public.vehicles where id = v_vehicle_id;
  if v_doc_rec.review_status <> 'approved' or v_veh_verified_check is distinct from true then
    raise exception 'FAIL: admin_review_vehicle_document did not approve RC and verify vehicle';
  end if;
  v_doc_rec := public.admin_review_vehicle_document(v_doc_id_2, 'rejected', 'Duplicate RC submission rejected');
  if v_doc_rec.review_status <> 'rejected' then
    raise exception 'FAIL: admin_review_vehicle_document reject transition failed';
  end if;

  -- (9) admin_list_chat_reports
  select count(*) into v_cnt
  from public.admin_list_chat_reports('open', 20, 0) cr
  where cr.id = v_report_id
    and cr.evidence_snapshot ->> 'message_body' = 'Security test chat message';
  if v_cnt <> 1 then
    raise exception 'FAIL: admin_list_chat_reports did not expose report evidence snapshot to admin';
  end if;

  -- (10) admin_moderate_chat_report
  v_report_rec := public.admin_moderate_chat_report(v_report_id, 'resolved', 'Reviewed cleanly by active admin', 'warned');
  if v_report_rec.status <> 'resolved'
     or v_report_rec.moderation_action <> 'warned'
     or v_report_rec.evidence_snapshot ->> 'message_body' <> 'Security test chat message' then
    raise exception 'FAIL: admin_moderate_chat_report altered evidence or failed status update';
  end if;

  -- (11) admin_list_booking_disputes (both work and vehicle disputes)
  select count(*) into v_cnt
  from public.admin_list_booking_disputes('all', 20, 0) d
  where (d.booking_kind_out = 'work' and d.booking_id = v_booking_id)
     or (d.booking_kind_out = 'vehicle' and d.booking_id = v_veh_booking_id);
  if v_cnt <> 2 then
    raise exception 'FAIL: admin_list_booking_disputes did not list both work and vehicle disputes';
  end if;

  -- (12) admin_resolve_booking_dispute (work resolve_complete + vehicle resolve_cancel)
  v_dispute_res := public.admin_resolve_booking_dispute('work', v_booking_id, 'resolve_complete', 'Work verified complete');
  select status into v_wb_status from public.work_bookings where id = v_booking_id;
  if v_dispute_res ->> 'status' <> 'completed' or v_wb_status <> 'completed' then
    raise exception 'FAIL: work dispute resolve_complete transition failed (%)', v_wb_status;
  end if;

  v_dispute_res := public.admin_resolve_booking_dispute('vehicle', v_veh_booking_id, 'resolve_cancel', 'Rental dispute settled cancelled');
  select status into v_vb_status from public.vehicle_bookings where id = v_veh_booking_id;
  if v_dispute_res ->> 'status' <> 'cancelled' or v_vb_status <> 'cancelled' then
    raise exception 'FAIL: vehicle dispute resolve_cancel transition failed (%)', v_vb_status;
  end if;

  -- (13) admin_scan_fraud_alerts (triggers rule 4 duplicate RC, then dedupes on immediate rescan)
  v_scan_cnt := public.admin_scan_fraud_alerts();
  if v_scan_cnt < 1 then
    raise exception 'FAIL: admin_scan_fraud_alerts inserted % alerts (expected >= 1 for duplicate RC)', v_scan_cnt;
  end if;
  v_rescan_cnt := public.admin_scan_fraud_alerts();
  if v_rescan_cnt <> 0 then
    raise exception 'FAIL: admin_scan_fraud_alerts failed deduplication on immediate rescan (%)', v_rescan_cnt;
  end if;

  -- (14) admin_list_fraud_alerts
  select f.id into v_alert_id
  from public.admin_list_fraud_alerts('open', 20, 0) f
  where f.signal_type = 'duplicated_vehicle_listings'
  limit 1;
  if v_alert_id is null then
    raise exception 'FAIL: admin_list_fraud_alerts did not return duplicated_vehicle_listings alert';
  end if;

  -- (15) admin_review_fraud_alert
  v_alert_rec := public.admin_review_fraud_alert(v_alert_id, 'dismissed_false_positive', 'Dismissed staging duplicate RC check');
  if v_alert_rec.status <> 'dismissed_false_positive' or v_alert_rec.reviewed_by <> v_admin_id then
    raise exception 'FAIL: admin_review_fraud_alert did not dismiss alert cleanly';
  end if;

  -- (16) admin_list_audit_logs
  select count(*) into v_cnt
  from public.admin_list_audit_logs('all', 100, 0) l
  where l.action_type in (
    'user_suspended', 'user_restored',
    'user_verification_needs_info', 'user_verified',
    'vehicle_doc_viewed', 'vehicle_doc_approved', 'vehicle_doc_rejected',
    'chat_report_resolved',
    'work_dispute_resolved', 'vehicle_dispute_resolved',
    'fraud_scan_run', 'fraud_alert_dismissed'
  );
  if v_cnt < 12 then
    raise exception 'FAIL: admin_list_audit_logs missing expected audit events (got %)', v_cnt;
  end if;

  -- ===========================================================================
  -- 12. Trigger Integrity: Protected Chat Evidence & Audit Log Immutability
  --     Tested across ordinary authenticated user, active admin, service_role, and owner.
  -- ===========================================================================
  -- 12a. Active admin CANNOT directly UPDATE or DELETE append-only audit logs
  select l.id into v_audit_id
  from public.admin_list_audit_logs('all', 1, 0) l;

  begin
    update public.admin_audit_logs set reason = 'Admin direct tamper' where id = v_audit_id;
    raise exception 'FAIL: active admin altered admin_audit_logs';
  exception when insufficient_privilege then null;
  end;

  begin
    delete from public.admin_audit_logs where id = v_audit_id;
    raise exception 'FAIL: active admin deleted admin_audit_logs';
  exception when insufficient_privilege then null;
  end;

  -- Active admin CANNOT alter evidence_snapshot directly via table DML
  begin
    update public.chat_reports set evidence_snapshot = '{}'::jsonb where id = v_report_id;
    raise exception 'FAIL: active admin directly altered chat_reports';
  exception when insufficient_privilege then null;
  end;

  -- 12b. Ordinary authenticated reporter cannot read evidence_snapshot or UPDATE chat_reports
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', v_labour_id, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', v_labour_id::text, true);
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  execute 'set local role authenticated';

  begin
    perform evidence_snapshot from public.chat_reports where id = v_report_id;
    raise exception 'FAIL: ordinary user read chat_reports.evidence_snapshot column';
  exception when insufficient_privilege then null;
  end;

  begin
    update public.chat_reports set status = 'dismissed' where id = v_report_id;
    raise exception 'FAIL: ordinary user updated chat_reports';
  exception when insufficient_privilege then null;
  end;

  -- 12c. service_role triggers protect_chat_report_evidence() & prevent_admin_audit_mutation()
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('role', 'service_role')::text, true);
  perform set_config('request.jwt.claim.role', 'service_role', true);
  execute 'set local role service_role';

  begin
    update public.chat_reports set evidence_snapshot = '{}'::jsonb where id = v_report_id;
    raise exception 'FAIL: service_role mutated chat_reports.evidence_snapshot';
  exception when insufficient_privilege then null;
  end;

  begin
    update public.chat_reports set reporter_id = v_owner_id where id = v_report_id;
    raise exception 'FAIL: service_role mutated chat_reports.reporter_id';
  exception when insufficient_privilege then null;
  end;

  -- Intended service_role moderation note update (preserving evidence_snapshot & actor refs) succeeds
  update public.chat_reports
  set moderation_notes = 'Service-role non-evidence note update preserved trigger integrity'
  where id = v_report_id;

  begin
    update public.admin_audit_logs set reason = 'Service-role tamper' where id = v_audit_id;
    raise exception 'FAIL: service_role mutated admin_audit_logs';
  exception when insufficient_privilege then null;
  end;

  begin
    delete from public.admin_audit_logs where id = v_audit_id;
    raise exception 'FAIL: service_role deleted admin_audit_logs';
  exception when insufficient_privilege then null;
  end;

  -- 12d. Owner (postgres) session triggers block evidence & audit mutations too, while
  --      append_admin_audit_log() continues recording new entries after ACL revocation.
  execute 'reset role';
  perform set_config('request.jwt.claims', '{}', true);
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.jwt.claim.role', '', true);

  v_audit_id := public.append_admin_audit_log(
    v_admin_id, 'fraud_scan_run', 'system', null, null, '0', 'Owner helper integrity check', '{}'::jsonb
  );
  if v_audit_id is null then
    raise exception 'FAIL: append_admin_audit_log failed inside owner context';
  end if;

  begin
    update public.chat_reports set evidence_snapshot = '{}'::jsonb where id = v_report_id;
    raise exception 'FAIL: owner mutated chat report evidence_snapshot despite trigger';
  exception when insufficient_privilege then null;
  end;

  begin
    update public.admin_audit_logs set reason = 'Owner tamper' where id = v_audit_id;
    raise exception 'FAIL: owner mutated admin_audit_logs despite prevent_admin_audit_mutation()';
  exception when insufficient_privilege then null;
  end;

  begin
    delete from public.admin_audit_logs where id = v_audit_id;
    raise exception 'FAIL: owner deleted admin_audit_logs despite prevent_admin_audit_mutation()';
  exception when insufficient_privilege then null;
  end;
end $$;

-- ===========================================================================
-- 13. Migration 0011: work_posts <-> work_applications RLS non-recursion & auth
-- ===========================================================================
do $$
declare
  v_rec_farmer_id uuid := '31111111-1111-4111-8111-111111111101';
  v_rec_acc_labour_id uuid := '31111111-1111-4111-8111-111111111102';
  v_rec_pend_labour_id uuid := '31111111-1111-4111-8111-111111111103';
  v_rec_unrelated_id uuid := '31111111-1111-4111-8111-111111111104';
  v_rec_admin_id uuid := '31111111-1111-4111-8111-111111111105';
  v_rec_post_id uuid := '41111111-1111-4111-8111-111111111101';
  v_rec_other_post_id uuid := '41111111-1111-4111-8111-111111111102';
  v_rec_acc_app_id uuid;
  v_rec_pend_app_id uuid;
  v_rec_other_acc_app_id uuid;
  v_is_definer boolean;
  v_has_public_exec boolean;
  v_has_search_path boolean;
  v_proconfig text[];
  v_fn_owner oid;
  v_ns_owner oid;
  v_wa_owner oid;
  v_owner_bypass boolean;
  v_unpriv_role_bypass boolean;
  v_preflight_count integer;
  v_rls_wp boolean;
  v_force_wp boolean;
  v_rls_wa boolean;
  v_force_wa boolean;
  v_cnt bigint;
  v_updated integer;
  v_helper_res boolean;
begin
  -- Verify private.is_accepted_work_applicant(uuid) properties, owner privilege, and locked ACLs
  select p.prosecdef,
         (
           exists (
             select 1
             from unnest(coalesce(p.proconfig, '{}'::text[])) as cfg
             where cfg in ('search_path=""', 'search_path=')
           )
           and not exists (
             select 1
             from unnest(coalesce(p.proconfig, '{}'::text[])) as cfg
             where cfg like 'search_path=%'
               and cfg not in ('search_path=""', 'search_path=')
           )
         ),
         p.proconfig,
         p.proowner,
         n.nspowner,
         (r.rolsuper or r.rolbypassrls),
         exists (
           select 1
           from aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
           where a.grantee = 0 and a.privilege_type = 'EXECUTE'
         )
  into v_is_definer, v_has_search_path, v_proconfig, v_fn_owner, v_ns_owner, v_owner_bypass, v_has_public_exec
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  join pg_roles r on r.oid = p.proowner
  where n.nspname = 'private'
    and p.proname = 'is_accepted_work_applicant'
    and p.pronargs = 1
    and p.proargtypes[0] = 'uuid'::regtype;

  -- Positive preflight check: actual helper owner matched via r.oid = p.proowner must have SUPERUSER or BYPASSRLS
  select count(*), coalesce(bool_and(r.rolsuper or r.rolbypassrls), false)
  into v_preflight_count, v_owner_bypass
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  join pg_roles r on r.oid = p.proowner
  where n.nspname = 'private'
    and p.proname = 'is_accepted_work_applicant'
    and p.pronargs = 1
    and p.proargtypes[0] = 'uuid'::regtype;

  if v_preflight_count <> 1 or v_owner_bypass is distinct from true then
    raise exception 'FAIL: migration 0011 preflight expected 1 privileged owner match (r.oid = p.proowner), got count=% bypass=%', v_preflight_count, v_owner_bypass;
  end if;

  -- Separate unprivileged-role negative check: verify 'authenticated' in pg_roles lacks SUPERUSER/BYPASSRLS
  select (r.rolsuper or r.rolbypassrls)
  into v_unpriv_role_bypass
  from pg_roles r
  where r.rolname = 'authenticated';

  if v_unpriv_role_bypass is distinct from false then
    raise exception 'FAIL: expected false (not %) for authenticated role (rolsuper or rolbypassrls) in pg_roles', v_unpriv_role_bypass;
  end if;

  select relowner, relrowsecurity, relforcerowsecurity
  into v_wa_owner, v_rls_wa, v_force_wa
  from pg_class where oid = 'public.work_applications'::regclass;

  if v_is_definer is distinct from true then
    raise exception 'FAIL: private.is_accepted_work_applicant(uuid) must be SECURITY DEFINER';
  end if;
  if v_has_search_path is distinct from true then
    raise exception 'FAIL: private.is_accepted_work_applicant(uuid) must enforce empty search_path (proconfig=%)', v_proconfig;
  end if;
  if v_owner_bypass is distinct from true then
    raise exception 'FAIL: owner of private.is_accepted_work_applicant(uuid) lacks SUPERUSER or BYPASSRLS';
  end if;
  if v_fn_owner is distinct from v_wa_owner or v_ns_owner is distinct from v_fn_owner then
    raise exception 'FAIL: schema private and helper owner must match migration table owner';
  end if;
  if v_has_public_exec or has_function_privilege('public', 'private.is_accepted_work_applicant(uuid)', 'execute') then
    raise exception 'FAIL: private.is_accepted_work_applicant(uuid) grants EXECUTE to PUBLIC';
  end if;
  if has_schema_privilege('public', 'private', 'usage') then
    raise exception 'FAIL: PUBLIC must NOT have USAGE on schema private';
  end if;
  if has_schema_privilege('anon', 'private', 'usage') then
    raise exception 'FAIL: anon must NOT have USAGE on schema private';
  end if;
  if not has_schema_privilege('authenticated', 'private', 'usage') then
    raise exception 'FAIL: authenticated must retain USAGE on schema private for work_posts RLS';
  end if;
  if has_function_privilege('anon', 'private.is_accepted_work_applicant(uuid)', 'execute') then
    raise exception 'FAIL: anon must NOT execute private.is_accepted_work_applicant(uuid)';
  end if;
  if has_function_privilege('service_role', 'private.is_accepted_work_applicant(uuid)', 'execute') then
    raise exception 'FAIL: service_role must NOT hold redundant EXECUTE on private.is_accepted_work_applicant(uuid)';
  end if;
  if not has_function_privilege('authenticated', 'private.is_accepted_work_applicant(uuid)', 'execute') then
    raise exception 'FAIL: authenticated must retain EXECUTE on private.is_accepted_work_applicant(uuid)';
  end if;

  -- Verify ENABLE + FORCE ROW LEVEL SECURITY remain active on both tables
  select relrowsecurity, relforcerowsecurity into v_rls_wp, v_force_wp
  from pg_class where oid = 'public.work_posts'::regclass;

  if not (v_rls_wp and v_force_wp and v_rls_wa and v_force_wa) then
    raise exception 'FAIL: FORCE ROW LEVEL SECURITY missing on work_posts or work_applications';
  end if;

  -- Seed isolated regression test fixtures inside transaction
  insert into auth.users (id, email, raw_user_meta_data)
  values
    (v_rec_farmer_id, 'rec-farmer@staging.agrosetu.test', jsonb_build_object('role', 'farmer', 'full_name', 'Rec Farmer')),
    (v_rec_acc_labour_id, 'rec-acc-labour@staging.agrosetu.test', jsonb_build_object('role', 'labour', 'full_name', 'Rec Accepted Labour')),
    (v_rec_pend_labour_id, 'rec-pend-labour@staging.agrosetu.test', jsonb_build_object('role', 'labour', 'full_name', 'Rec Pending Labour')),
    (v_rec_unrelated_id, 'rec-unrelated@staging.agrosetu.test', jsonb_build_object('role', 'farmer', 'full_name', 'Rec Unrelated User')),
    (v_rec_admin_id, 'rec-admin@staging.agrosetu.test', jsonb_build_object('role', 'farmer', 'full_name', 'Rec Admin User'));

  update public.profiles
  set latitude = 12.52, longitude = 76.89, state = 'Karnataka', district = 'Mandya', taluk = 'Mandya'
  where id in (v_rec_farmer_id, v_rec_acc_labour_id, v_rec_pend_labour_id, v_rec_unrelated_id);

  update public.profiles
  set role = 'admin', role_verified = true, is_active = true
  where id = v_rec_admin_id;

  insert into public.work_posts (
    id, farmer_id, title, description, work_category, required_workers,
    start_date, expected_duration_value, expected_duration_unit, wage_type, wage_amount,
    latitude, longitude, share_exact_location, status
  )
  values
    (
      v_rec_post_id, v_rec_farmer_id, 'Recursion Regression Post', 'Verifying non-recursive RLS between work_posts and work_applications',
      'harvesting', 2, current_date + 3, 2, 'days', 'daily', 650, 12.52, 76.89, false, 'published'
    ),
    (
      v_rec_other_post_id, v_rec_unrelated_id, 'Other Farmer Post', 'Cross-user membership isolation fixture',
      'sowing', 1, current_date + 4, 1, 'days', 'daily', 700, 12.54, 76.91, true, 'published'
    );

  -- Submit accepted and pending applications via real RPCs
  perform set_config('request.jwt.claims', json_build_object('sub', v_rec_acc_labour_id, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', v_rec_acc_labour_id::text, true);
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  execute 'set local role authenticated';
  select (public.apply_for_work_post(v_rec_post_id, 'Accepted applicant fixture', null)).id into v_rec_acc_app_id;

  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', v_rec_pend_labour_id, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', v_rec_pend_labour_id::text, true);
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  execute 'set local role authenticated';
  select (public.apply_for_work_post(v_rec_post_id, 'Pending applicant fixture', null)).id into v_rec_pend_app_id;
  select (public.apply_for_work_post(v_rec_other_post_id, 'Accepted on other post fixture', null)).id into v_rec_other_acc_app_id;

  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', v_rec_unrelated_id, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', v_rec_unrelated_id::text, true);
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  execute 'set local role authenticated';
  perform public.decide_work_application(v_rec_other_acc_app_id, 'accepted', 'Accepted on second post');

  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', v_rec_farmer_id, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', v_rec_farmer_id::text, true);
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  execute 'set local role authenticated';
  perform public.decide_work_application(v_rec_acc_app_id, 'accepted', 'Accepted for regression check');

  -- A. Farmer owner: direct SELECT & UPDATE on work_posts and SELECT on work_applications (no 42P17 recursion)
  select count(*) into v_cnt from public.work_posts where id = v_rec_post_id;
  if v_cnt <> 1 then
    raise exception 'FAIL: farmer could not select own work_post without recursion';
  end if;

  update public.work_posts
  set title = 'Recursion Regression Post Updated'
  where id = v_rec_post_id;
  get diagnostics v_updated = row_count;
  if v_updated <> 1 then
    raise exception 'FAIL: farmer UPDATE on work_posts affected % rows, expected 1', v_updated;
  end if;

  select count(*) into v_cnt from public.work_applications where work_post_id = v_rec_post_id;
  if v_cnt <> 2 then
    raise exception 'FAIL: farmer expected 2 work_applications for own post, got %', v_cnt;
  end if;

  -- B. Accepted labourer: hidden when share_exact_location = false, visible when share_exact_location = true, cannot UPDATE
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', v_rec_acc_labour_id, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', v_rec_acc_labour_id::text, true);
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  execute 'set local role authenticated';

  select count(*) into v_cnt from public.work_posts where id = v_rec_post_id;
  if v_cnt <> 0 then
    raise exception 'FAIL: accepted labourer saw exact work_post row while share_exact_location = false';
  end if;

  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', v_rec_farmer_id, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', v_rec_farmer_id::text, true);
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  execute 'set local role authenticated';
  update public.work_posts set share_exact_location = true where id = v_rec_post_id;

  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', v_rec_acc_labour_id, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', v_rec_acc_labour_id::text, true);
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  execute 'set local role authenticated';

  select private.is_accepted_work_applicant(v_rec_post_id) into v_helper_res;
  if v_helper_res is distinct from true then
    raise exception 'FAIL: private.is_accepted_work_applicant did not return true for accepted labourer';
  end if;

  -- Accepted labourer on post 1 cannot probe or infer another labourer's accepted membership on post 2
  select private.is_accepted_work_applicant(v_rec_other_post_id) into v_helper_res;
  if v_helper_res is distinct from false then
    raise exception 'FAIL: private.is_accepted_work_applicant leaked membership on another post';
  end if;

  -- Null post ID must return strict false, never NULL
  select private.is_accepted_work_applicant(null::uuid) into v_helper_res;
  if v_helper_res is distinct from false then
    raise exception 'FAIL: private.is_accepted_work_applicant(null::uuid) did not return false';
  end if;

  select count(*) into v_cnt from public.work_posts where id = v_rec_post_id;
  if v_cnt <> 1 then
    raise exception 'FAIL: accepted labourer could not view permitted work_post after share_exact_location = true';
  end if;

  update public.work_posts set title = 'Tamper By Accepted Worker' where id = v_rec_post_id;
  get diagnostics v_updated = row_count;
  if v_updated <> 0 then
    raise exception 'FAIL: accepted labourer updated work_post row';
  end if;

  -- C. Pending labourer: blocked from work_posts even when share_exact_location = true, only sees own application
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', v_rec_pend_labour_id, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', v_rec_pend_labour_id::text, true);
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  execute 'set local role authenticated';

  select private.is_accepted_work_applicant(v_rec_post_id) into v_helper_res;
  if v_helper_res is distinct from false then
    raise exception 'FAIL: private.is_accepted_work_applicant returned non-false for pending labourer';
  end if;

  select private.is_accepted_work_applicant(v_rec_other_post_id) into v_helper_res;
  if v_helper_res is distinct from true then
    raise exception 'FAIL: private.is_accepted_work_applicant failed for labourer accepted on second post';
  end if;

  select count(*) into v_cnt from public.work_posts where id = v_rec_post_id;
  if v_cnt <> 0 then
    raise exception 'FAIL: pending labourer selected work_post row';
  end if;

  update public.work_posts set title = 'Tamper By Pending Worker' where id = v_rec_post_id;
  get diagnostics v_updated = row_count;
  if v_updated <> 0 then
    raise exception 'FAIL: pending labourer updated work_post row';
  end if;

  select count(*) into v_cnt from public.work_applications where work_post_id = v_rec_post_id;
  if v_cnt <> 1 then
    raise exception 'FAIL: pending labourer expected only 1 own application, saw %', v_cnt;
  end if;

  -- D. Unrelated user: 0 work_posts rows, 0 work_applications rows, 0 updated
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', v_rec_unrelated_id, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', v_rec_unrelated_id::text, true);
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  execute 'set local role authenticated';

  select private.is_accepted_work_applicant(v_rec_post_id) into v_helper_res;
  if v_helper_res is distinct from false then
    raise exception 'FAIL: private.is_accepted_work_applicant returned non-false for unrelated user';
  end if;

  select count(*) into v_cnt from public.work_posts where id = v_rec_post_id;
  if v_cnt <> 0 then
    raise exception 'FAIL: unrelated user selected work_post row';
  end if;

  update public.work_posts set title = 'Tamper By Unrelated' where id = v_rec_post_id;
  get diagnostics v_updated = row_count;
  if v_updated <> 0 then
    raise exception 'FAIL: unrelated user updated work_post row';
  end if;

  select count(*) into v_cnt from public.work_applications where work_post_id = v_rec_post_id;
  if v_cnt <> 0 then
    raise exception 'FAIL: unrelated user viewed work_applications rows';
  end if;

  -- E. Active admin: can inspect post and both applications without recursion
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', v_rec_admin_id, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', v_rec_admin_id::text, true);
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  execute 'set local role authenticated';

  select count(*) into v_cnt from public.work_posts where id = v_rec_post_id;
  if v_cnt <> 1 then
    raise exception 'FAIL: active admin could not view work_post';
  end if;

  select count(*) into v_cnt from public.work_applications where work_post_id = v_rec_post_id;
  if v_cnt <> 2 then
    raise exception 'FAIL: active admin expected 2 work_applications, got %', v_cnt;
  end if;

  -- F. NULL auth.uid() & anon role denials
  execute 'reset role';
  perform set_config('request.jwt.claims', '{}', true);
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  execute 'set local role authenticated';

  select private.is_accepted_work_applicant(v_rec_post_id) into v_helper_res;
  if v_helper_res is distinct from false then
    raise exception 'FAIL: private.is_accepted_work_applicant returned non-false when auth.uid() is null';
  end if;

  select count(*) into v_cnt from public.work_posts where id = v_rec_post_id;
  if v_cnt <> 0 then
    raise exception 'FAIL: null auth.uid() selected work_post row';
  end if;

  execute 'reset role';
  execute 'set local role anon';

  begin
    perform private.is_accepted_work_applicant(v_rec_post_id);
    raise exception 'FAIL: anon executed private.is_accepted_work_applicant(uuid)';
  exception when insufficient_privilege then null;
  end;

  begin
    select count(*) into v_cnt from public.work_posts where id = v_rec_post_id;
    if v_cnt <> 0 then
      raise exception 'FAIL: anon read work_posts row';
    end if;
  exception when insufficient_privilege then null;
  end;

  execute 'reset role';
end $$;

-- ===========================================================================
-- 14. Migration 0012: report_chat_content 42702 non-ambiguity, auth & ACLs
-- ===========================================================================
do $$
declare
  v_farmer_id uuid := '11111111-1111-4111-8111-111111111101';
  v_owner_id uuid := '11111111-1111-4111-8111-111111111102';
  v_labour_id uuid := '11111111-1111-4111-8111-111111111104';
  v_dummy_msg_id uuid := '99999999-9999-4999-8999-999999999999';
  v_conv_id uuid;
  v_msg_id uuid;
  v_is_definer boolean;
  v_has_search_path boolean;
  v_has_public_exec boolean;
  v_report_id uuid;
  v_reason public.chat_report_reason;
  v_status public.chat_report_status;
  v_created_at timestamptz;
begin
  -- Verify report_chat_content preserves SECURITY DEFINER, search_path = public, and Class B ACLs
  select p.prosecdef,
         coalesce('search_path=public' = any(p.proconfig), false),
         exists (
           select 1
           from aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
           where a.grantee = 0 and a.privilege_type = 'EXECUTE'
         )
  into v_is_definer, v_has_search_path, v_has_public_exec
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
    and p.proname = 'report_chat_content'
    and p.pronargs = 4
    and p.proargtypes[0] = 'uuid'::regtype
    and p.proargtypes[1] = 'public.chat_report_reason'::regtype
    and p.proargtypes[2] = 'text'::regtype
    and p.proargtypes[3] = 'uuid'::regtype;

  if v_is_definer is distinct from true or v_has_search_path is distinct from true then
    raise exception 'FAIL: report_chat_content must retain SECURITY DEFINER and search_path = public';
  end if;
  if v_has_public_exec or has_function_privilege('public', 'public.report_chat_content(uuid, public.chat_report_reason, text, uuid)', 'execute') then
    raise exception 'FAIL: report_chat_content must NOT grant EXECUTE to PUBLIC';
  end if;
  if has_function_privilege('anon', 'public.report_chat_content(uuid, public.chat_report_reason, text, uuid)', 'execute') then
    raise exception 'FAIL: anon must NOT execute report_chat_content';
  end if;
  if not has_function_privilege('authenticated', 'public.report_chat_content(uuid, public.chat_report_reason, text, uuid)', 'execute') then
    raise exception 'FAIL: authenticated must retain EXECUTE on report_chat_content';
  end if;

  select c.id into v_conv_id
  from public.conversations c
  where c.farmer_id = v_farmer_id
    and c.labour_id = v_labour_id
  order by c.created_at desc
  limit 1;

  select m.id into v_msg_id
  from public.chat_messages m
  where m.conversation_id = v_conv_id
  order by m.created_at desc
  limit 1;

  if v_conv_id is null or v_msg_id is null then
    raise exception 'FAIL: missing conversation/message fixture from Section 7';
  end if;

  -- A. Participant reporting a specific message exercises both c.id and m.id paths without 42702
  perform set_config('request.jwt.claims', json_build_object('sub', v_farmer_id, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', v_farmer_id::text, true);
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  execute 'set local role authenticated';

  select r.id, r.reason_code, r.status, r.created_at
  into v_report_id, v_reason, v_status, v_created_at
  from public.report_chat_content(
    v_conv_id,
    'harassment'::public.chat_report_reason,
    'Regression check reporting message id without 42702 ambiguity',
    v_msg_id
  ) r;

  if v_report_id is null or v_reason <> 'harassment' or v_status <> 'open' or v_created_at is null then
    raise exception 'FAIL: message-scoped report_chat_content returned unexpected row';
  end if;

  -- B. Participant reporting conversation without target_message_id (NULL path) also succeeds
  v_report_id := null;
  select r.id, r.reason_code, r.status, r.created_at
  into v_report_id, v_reason, v_status, v_created_at
  from public.report_chat_content(
    v_conv_id,
    'spam'::public.chat_report_reason,
    'Regression check reporting conversation without message id',
    null::uuid
  ) r;

  if v_report_id is null or v_reason <> 'spam' or v_status <> 'open' or v_created_at is null then
    raise exception 'FAIL: conversation-scoped report_chat_content returned unexpected row';
  end if;

  -- C. Mismatched message_id still rejected cleanly with 22023
  begin
    perform * from public.report_chat_content(
      v_conv_id,
      'spam'::public.chat_report_reason,
      'Regression check for non-member message rejection',
      v_dummy_msg_id
    );
    raise exception 'FAIL: report_chat_content accepted nonexistent message_id';
  exception when sqlstate '22023' then null;
  end;

  -- D. Unrelated authenticated user remains rejected with 42501
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', v_owner_id, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', v_owner_id::text, true);
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  execute 'set local role authenticated';

  begin
    perform * from public.report_chat_content(
      v_conv_id,
      'spam'::public.chat_report_reason,
      'Unauthorized non-participant report attempt',
      v_msg_id
    );
    raise exception 'FAIL: non-participant executed report_chat_content successfully';
  exception when sqlstate '42501' then null;
  end;

  execute 'reset role';
end $$;

rollback;
