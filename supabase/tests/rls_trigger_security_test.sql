-- Rollback-only PostgreSQL security verification for SECURITY INVOKER trigger guards.
-- Realistic Supabase PostgREST simulation: sets BOTH `request.jwt.claims` JSON and
-- individual `request.jwt.claim.*` GUCs + `SET LOCAL ROLE`.
-- Tests:
--   1. pg_proc.prosecdef = false for protect_profile_privileged_columns, validate_work_post_write,
--      protect_vehicle_privileged_columns, and protect_vehicle_doc_review_fields.
--   2. Farmer & Vehicle Owner (`authenticated`): allowed on own safe fields, blocked (`42501`) on
--      privileged column tampering, accepted_workers_count tampering, spoofed INSERT review fields,
--      and GUC claim spoofing.
--   3. Admin (`authenticated` + admin profile): allowed via admin RPCs & direct admin vehicle update.
--   4. Service-role (`SET LOCAL ROLE service_role`) & DB Admin (`postgres`): allowed directly.
--   5. Security privilege & search_path hardening:
--      - has_function_privilege('anon', ...) = false and zero PUBLIC execute ACL on
--        current_user_is_admin(), get_safe_profile_location(uuid), and
--        is_conversation_participant(uuid, uuid).
--      - has_function_privilege('authenticated', ...) = true for those application functions.
--      - anon SQL role invocation & auth.uid() IS NULL rejection on get_safe_profile_location.
--      - search_path=public configured on set_updated_at(), build_work_terms_snapshot(), and
--        mask_phone_number(text).
-- Wrapped strictly in BEGIN ... ROLLBACK with zero persistent writes.

begin;

do $$
declare
  v_fn text;
  v_sig text;
  v_is_definer boolean;
  v_has_public_exec boolean;
  v_has_search_path boolean;
  v_farmer_id uuid := '11111111-1111-4111-8111-111111111101';
  v_owner_id uuid := '11111111-1111-4111-8111-111111111102';
  v_admin_id uuid := '11111111-1111-4111-8111-111111111103';
  v_post_id uuid := '22222222-2222-4222-8222-222222222201';
  v_vehicle_id uuid := '22222222-2222-4222-8222-222222222202';
  v_doc_id uuid := '22222222-2222-4222-8222-222222222203';
  v_doc_status public.vehicle_doc_review_status;
  v_loc_count integer;
  v_msg_count bigint;
begin
  -- 1. Verify all 4 triggers are SECURITY INVOKER (prosecdef = false)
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

  -- Seed ephemeral auth + profiles cleanly inside rollback transaction
  insert into auth.users (id, email)
  values (v_farmer_id, 'sqltest-farmer@staging.agrosetu.test'),
         (v_owner_id, 'sqltest-owner@staging.agrosetu.test'),
         (v_admin_id, 'sqltest-admin@staging.agrosetu.test')
  on conflict (id) do nothing;

  insert into public.profiles (id, role, full_name, email)
  values
    (v_farmer_id, 'farmer', 'SQL Test Farmer', 'sqltest-farmer@staging.agrosetu.test'),
    (v_owner_id, 'vehicle_owner', 'SQL Test Owner', 'sqltest-owner@staging.agrosetu.test'),
    (v_admin_id, 'admin', 'SQL Test Admin', 'sqltest-admin@staging.agrosetu.test')
  on conflict (id) do update
  set role = excluded.role, role_verified = (excluded.role = 'admin'), is_active = true;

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
    manufacturing_year, rental_rate_amount, latitude, longitude
  )
  values (
    v_vehicle_id, v_owner_id, 'tractor', 'SQL Test Tractor', 'Mahindra', '575 DI',
    'Security trigger test tractor listing', 2023, 800, 12.52, 76.89
  )
  on conflict (id) do nothing;

  -- 2a. Simulate normal authenticated FARMER session
  perform set_config('request.jwt.claims', json_build_object('sub', v_farmer_id, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', v_farmer_id::text, true);
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  execute 'set local role authenticated';

  -- Safe updates permitted
  update public.profiles set full_name = 'Updated Farmer Name' where id = v_farmer_id;
  update public.work_posts set title = 'Updated Harvest Title' where id = v_post_id;

  -- Privileged profile columns rejected (column grants + trigger 42501)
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

  -- Work post capacity tampering rejected by validate_work_post_write() trigger
  begin
    update public.work_posts set accepted_workers_count = 1 where id = v_post_id;
    raise exception 'FAIL: farmer altered accepted_workers_count directly';
  exception when insufficient_privilege then null;
  end;

  -- 2b. Simulate normal authenticated VEHICLE OWNER session
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', v_owner_id, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', v_owner_id::text, true);
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  execute 'set local role authenticated';

  -- Normal safe vehicle update works (proves SECURITY INVOKER does not break owner updates!)
  update public.vehicles set title = 'Updated Tractor Name' where id = v_vehicle_id;

  -- Spoofed self-verification rejected cleanly by protect_vehicle_privileged_columns()
  begin
    update public.vehicles set registration_verified = true where id = v_vehicle_id;
    raise exception 'FAIL: vehicle owner altered registration_verified';
  exception when insufficient_privilege then null;
  end;

  -- GUC claim spoofing while still SQL role 'authenticated' -> MUST still fail!
  perform set_config('request.jwt.claims', json_build_object('sub', v_owner_id, 'role', 'service_role')::text, true);
  perform set_config('request.jwt.claim.role', 'service_role', true);
  begin
    update public.vehicles set registration_verified = true where id = v_vehicle_id;
    raise exception 'FAIL: GUC claim spoof bypassed SECURITY INVOKER trigger';
  exception when insufficient_privilege then null;
  end;

  -- Spoofed review_status = 'approved' on vehicle document INSERT is scrubbed to 'pending'
  perform set_config('request.jwt.claims', json_build_object('sub', v_owner_id, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  insert into public.vehicle_private_documents (
    id, vehicle_id, owner_id, document_type, storage_path, mime_type, file_size_bytes, review_status
  )
  values (
    v_doc_id, v_vehicle_id, v_owner_id, 'rc', v_owner_id::text || '/spoof-rc.png',
    'image/png', 1024, 'approved'
  );

  select review_status into v_doc_status
  from public.vehicle_private_documents
  where id = v_doc_id;
  if v_doc_status <> 'pending' then
    raise exception 'FAIL: spoofed INSERT review_status persisted as %', v_doc_status;
  end if;

  -- 3. Simulate authorized ADMIN authenticated session
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', v_admin_id, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', v_admin_id::text, true);
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  execute 'set local role authenticated';

  -- Admin RPCs update profiles/docs through SECURITY DEFINER helpers + column-grant-safe flow
  perform public.admin_review_vehicle_document(v_doc_id, 'approved', 'SQL admin test check');
  perform public.admin_set_user_suspension(v_farmer_id, false, 'SQL admin test suspend');
  perform public.admin_set_user_suspension(v_farmer_id, true, 'SQL admin test restore');
  -- Direct admin UPDATE on vehicles table (granted full UPDATE + admin policy) works
  update public.vehicles set registration_verified = true where id = v_vehicle_id;

  -- 4. Simulate Supabase PostgREST service_role request -> allowed directly
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('role', 'service_role')::text, true);
  perform set_config('request.jwt.claim.role', 'service_role', true);
  execute 'set local role service_role';

  update public.profiles set role = 'labour', role_verified = true where id = v_farmer_id;

  -- 5. Simulate trusted DB admin ('postgres') -> allowed directly
  execute 'reset role';
  update public.profiles set role = 'farmer', role_verified = false where id = v_farmer_id;

  -- 6. Function privilege regression checks via has_function_privilege() & ACL inspection
  foreach v_sig in array array[
    'public.current_user_is_admin()',
    'public.get_safe_profile_location(uuid)',
    'public.is_conversation_participant(uuid, uuid)'
  ] loop
    if has_function_privilege('anon', v_sig, 'execute') is distinct from false then
      raise exception 'Security regression: anon must NOT have EXECUTE on %', v_sig;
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
      raise exception 'Security regression: PUBLIC must NOT have EXECUTE on %', v_sig;
    end if;

    if has_function_privilege('authenticated', v_sig, 'execute') is distinct from true then
      raise exception 'Security regression: authenticated MUST retain EXECUTE on %', v_sig;
    end if;
  end loop;

  -- 7. Helper functions must declare explicit search_path = public and deny anon execution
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

  -- 8. Direct role execution verification (anon rejected, auth.uid() IS NULL rejected, authenticated allowed)
  perform set_config('request.jwt.claims', '', true);
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.jwt.claim.role', '', true);

  -- 8a. auth.uid() IS NULL guard on get_safe_profile_location(uuid)
  begin
    perform * from public.get_safe_profile_location(v_farmer_id);
    raise exception 'FAIL: get_safe_profile_location allowed null auth.uid()';
  exception when insufficient_privilege then null;
  end;

  -- 8b. SQL role anon blocked from direct execution
  execute 'set local role anon';
  begin
    perform public.current_user_is_admin();
    raise exception 'FAIL: anon executed current_user_is_admin()';
  exception when insufficient_privilege then null;
  end;
  begin
    perform * from public.get_safe_profile_location(v_farmer_id);
    raise exception 'FAIL: anon executed get_safe_profile_location(uuid)';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.is_conversation_participant(gen_random_uuid(), v_farmer_id);
    raise exception 'FAIL: anon executed is_conversation_participant(uuid, uuid)';
  exception when insufficient_privilege then null;
  end;

  -- 8c. Authenticated role retains execution and RLS policies continue working
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', v_farmer_id, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', v_farmer_id::text, true);
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  execute 'set local role authenticated';

  if public.current_user_is_admin() then
    raise exception 'FAIL: non-admin farmer evaluated current_user_is_admin() = true';
  end if;

  select count(*) into v_loc_count from public.get_safe_profile_location(v_farmer_id);
  if v_loc_count <> 1 then
    raise exception 'FAIL: authenticated user could not invoke get_safe_profile_location(own_id)';
  end if;

  perform public.is_conversation_participant(gen_random_uuid(), v_farmer_id);
  select count(*) into v_msg_count from public.chat_messages;

  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', v_admin_id, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', v_admin_id::text, true);
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  execute 'set local role authenticated';

  if not public.current_user_is_admin() then
    raise exception 'FAIL: active admin evaluated current_user_is_admin() = false';
  end if;
end $$;

rollback;
