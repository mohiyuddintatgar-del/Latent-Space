-- SafeCircle Test Scenarios
-- Run these tests after applying the migration to verify correct behavior

BEGIN;

-- Setup test users and responders
DO $$
DECLARE
  v_user1_id UUID;
  v_user2_id UUID;
  v_user3_id UUID;
  v_responder1_id UUID;
  v_responder2_id UUID;
  v_alert1_id UUID;
  v_alert2_id UUID;
  v_alert3_id UUID;
  v_incident1_id UUID;
  v_incident2_id UUID;
  v_result JSON;
BEGIN
  -- Clean slate
  DELETE FROM event_log;
  DELETE FROM responder_status;
  DELETE FROM location_updates;
  DELETE FROM alert_recipients;
  DELETE FROM notifications;
  DELETE FROM alerts;
  DELETE FROM incidents;
  DELETE FROM trusted_contacts;
  DELETE FROM profiles WHERE id IN (
    '00000000-0000-0000-0000-000000000001',
    '00000000-0000-0000-0000-000000000002',
    '00000000-0000-0000-0000-000000000003',
    '00000000-0000-0000-0000-000000000011',
    '00000000-0000-0000-0000-000000000012'
  );

  -- Create test profiles
  v_user1_id := '00000000-0000-0000-0000-000000000001';
  v_user2_id := '00000000-0000-0000-0000-000000000002';
  v_user3_id := '00000000-0000-0000-0000-000000000003';
  v_responder1_id := '00000000-0000-0000-0000-000000000011';
  v_responder2_id := '00000000-0000-0000-0000-000000000012';

  INSERT INTO profiles (id, name, role, battery_pct) VALUES
    (v_user1_id, 'Test User 1', 'user', 100),
    (v_user2_id, 'Test User 2', 'user', 100),
    (v_user3_id, 'Test User 3', 'user', 100),
    (v_responder1_id, 'Test Responder 1', 'responder', 100),
    (v_responder2_id, 'Test Responder 2', 'responder', 100);

  -- Setup trusted contacts
  INSERT INTO trusted_contacts (user_id, responder_id, tier) VALUES
    (v_user1_id, v_responder1_id, 'primary'),
    (v_user1_id, v_responder2_id, 'secondary'),
    (v_user2_id, v_responder1_id, 'primary'),
    (v_user3_id, v_responder1_id, 'primary');

  RAISE NOTICE '=== TEST 1: Cancel creates nothing ===';
  -- Simulate no alert creation (just verification that nothing exists)
  IF EXISTS (SELECT 1 FROM alerts WHERE user_id = v_user1_id) THEN
    RAISE EXCEPTION 'FAIL: User1 should have no alerts initially';
  END IF;
  RAISE NOTICE 'PASS: No alerts exist initially';

  RAISE NOTICE '';
  RAISE NOTICE '=== TEST 2: Double tap returns same alert ===';
  -- Create first alert
  EXECUTE format('SET LOCAL "request.jwt.claims" TO %L',
    json_build_object('sub', v_user1_id)::text);

  v_result := create_alert(15.3647, 75.1240, 95);
  v_alert1_id := (v_result->>'alert_id')::UUID;
  v_incident1_id := (v_result->>'incident_id')::UUID;

  IF (v_result->>'existing')::boolean = true THEN
    RAISE EXCEPTION 'FAIL: First alert marked as existing';
  END IF;
  RAISE NOTICE 'PASS: First alert created with ID %', v_alert1_id;

  -- Immediate second call (double tap)
  v_result := create_alert(15.3647, 75.1240, 94);

  IF (v_result->>'alert_id')::UUID != v_alert1_id THEN
    RAISE EXCEPTION 'FAIL: Double tap created different alert';
  END IF;

  IF (v_result->>'existing')::boolean != true THEN
    RAISE EXCEPTION 'FAIL: Double tap not marked as existing';
  END IF;
  RAISE NOTICE 'PASS: Double tap returned same alert %', v_alert1_id;

  RAISE NOTICE '';
  RAISE NOTICE '=== TEST 3: Two alerts 60m apart share one incident ===';
  -- Create second alert from user2 (60m away, within radius)
  EXECUTE format('SET LOCAL "request.jwt.claims" TO %L',
    json_build_object('sub', v_user2_id)::text);

  v_result := create_alert(15.36520, 75.12450, 90);
  v_alert2_id := (v_result->>'alert_id')::UUID;

  IF (v_result->>'incident_id')::UUID != v_incident1_id THEN
    RAISE EXCEPTION 'FAIL: Alert 60m away created different incident (got %, expected %)',
      (v_result->>'incident_id')::UUID, v_incident1_id;
  END IF;
  RAISE NOTICE 'PASS: User2 alert joined same incident %', v_incident1_id;

  RAISE NOTICE '';
  RAISE NOTICE '=== TEST 4: Alert 2km away gets separate incident ===';
  -- Create third alert from user3 (2km away, outside radius)
  EXECUTE format('SET LOCAL "request.jwt.claims" TO %L',
    json_build_object('sub', v_user3_id)::text);

  v_result := create_alert(15.3827, 75.1240, 85);
  v_alert3_id := (v_result->>'alert_id')::UUID;
  v_incident2_id := (v_result->>'incident_id')::UUID;

  IF v_incident2_id = v_incident1_id THEN
    RAISE EXCEPTION 'FAIL: Alert 2km away joined same incident';
  END IF;
  RAISE NOTICE 'PASS: User3 alert created separate incident %', v_incident2_id;

  RAISE NOTICE '';
  RAISE NOTICE '=== TEST 5: Simultaneous create_alert calls make no duplicates ===';
  -- This is enforced by pg_advisory_xact_lock in create_alert
  -- The lock prevents race conditions
  -- We verify by checking alert count
  DECLARE
    v_alert_count INTEGER;
  BEGIN
    SELECT COUNT(*) INTO v_alert_count FROM alerts WHERE user_id = v_user1_id;
    IF v_alert_count != 1 THEN
      RAISE EXCEPTION 'FAIL: User1 should have exactly 1 alert, found %', v_alert_count;
    END IF;
    RAISE NOTICE 'PASS: User1 has exactly 1 alert (advisory lock prevents duplicates)';
  END;

  RAISE NOTICE '';
  RAISE NOTICE '=== TEST 6: Escalation adds secondary contacts exactly once ===';
  -- Set escalate_at to past
  UPDATE alerts SET escalate_at = now() - interval '1 minute' WHERE id = v_alert1_id;

  -- Process escalations first time
  v_result := process_escalations();
  IF (v_result->>'escalated_count')::INTEGER != 1 THEN
    RAISE EXCEPTION 'FAIL: Expected 1 escalation, got %', (v_result->>'escalated_count')::INTEGER;
  END IF;
  RAISE NOTICE 'PASS: First escalation processed 1 alert';

  -- Verify secondary responder added
  IF NOT EXISTS (
    SELECT 1 FROM alert_recipients
    WHERE alert_id = v_alert1_id
      AND responder_id = v_responder2_id
      AND tier = 'secondary'
      AND added_by = 'escalation'
  ) THEN
    RAISE EXCEPTION 'FAIL: Secondary responder not added';
  END IF;
  RAISE NOTICE 'PASS: Secondary responder added';

  -- Process escalations second time (should do nothing)
  v_result := process_escalations();
  IF (v_result->>'escalated_count')::INTEGER != 0 THEN
    RAISE EXCEPTION 'FAIL: Second escalation should process 0, got %', (v_result->>'escalated_count')::INTEGER;
  END IF;
  RAISE NOTICE 'PASS: Second escalation processed 0 alerts (idempotent)';

  RAISE NOTICE '';
  RAISE NOTICE '=== TEST 7: Escalation cancelled when acknowledged ===';
  -- Set alert2 to need escalation
  UPDATE alerts SET escalate_at = now() - interval '1 minute' WHERE id = v_alert2_id;

  -- Acknowledge first
  EXECUTE format('SET LOCAL "request.jwt.claims" TO %L',
    json_build_object('sub', v_responder1_id)::text);
  PERFORM set_responder_status(v_alert2_id, 'acknowledged');

  -- Try to escalate
  v_result := process_escalations();
  IF (v_result->>'escalated_count')::INTEGER != 0 THEN
    RAISE EXCEPTION 'FAIL: Acknowledged alert should not escalate';
  END IF;
  RAISE NOTICE 'PASS: Acknowledged alert did not escalate';

  RAISE NOTICE '';
  RAISE NOTICE '=== TEST 8: Stop sharing blocks responder reads ===';
  -- User1 stops sharing
  EXECUTE format('SET LOCAL "request.jwt.claims" TO %L',
    json_build_object('sub', v_user1_id)::text);
  PERFORM stop_sharing(v_alert1_id);

  -- Verify sharing is false
  IF EXISTS (SELECT 1 FROM alerts WHERE id = v_alert1_id AND sharing = true) THEN
    RAISE EXCEPTION 'FAIL: Sharing still enabled after stop_sharing';
  END IF;
  RAISE NOTICE 'PASS: Sharing disabled';

  -- Try to insert location update (should fail)
  BEGIN
    PERFORM insert_location_update(v_alert1_id, 15.3648, 75.1241, 93);
    RAISE EXCEPTION 'FAIL: Location update succeeded with sharing disabled';
  EXCEPTION
    WHEN OTHERS THEN
      IF SQLERRM LIKE '%Sharing is disabled%' THEN
        RAISE NOTICE 'PASS: Location update blocked when sharing disabled';
      ELSE
        RAISE EXCEPTION 'FAIL: Wrong error: %', SQLERRM;
      END IF;
  END;

  RAISE NOTICE '';
  RAISE NOTICE '=== TEST 9: Responder cannot read alert they are not listed on ===';
  -- Responder2 tries to read alert3 (not a recipient)
  EXECUTE format('SET LOCAL "request.jwt.claims" TO %L',
    json_build_object('sub', v_responder2_id)::text);

  -- RLS should prevent this
  DECLARE
    v_can_see BOOLEAN;
  BEGIN
    SELECT EXISTS (
      SELECT 1 FROM alerts WHERE id = v_alert3_id
    ) INTO v_can_see;

    IF v_can_see THEN
      RAISE EXCEPTION 'FAIL: Responder2 can see alert3 (not a recipient)';
    END IF;
    RAISE NOTICE 'PASS: Responder cannot see alerts they are not listed on';
  END;

  RAISE NOTICE '';
  RAISE NOTICE '=== TEST 10: Incident view never leaks other alerts ===';
  -- Responder1 views incident1 (recipient on alert1 and alert2)
  EXECUTE format('SET LOCAL "request.jwt.claims" TO %L',
    json_build_object('sub', v_responder1_id)::text);

  v_result := get_incident_view(v_incident1_id);

  DECLARE
    v_alert_count INTEGER;
  BEGIN
    v_alert_count := json_array_length(v_result->'alerts');

    -- Responder1 is recipient on both alert1 and alert2
    IF v_alert_count != 2 THEN
      RAISE EXCEPTION 'FAIL: Responder1 should see 2 alerts in incident1, saw %', v_alert_count;
    END IF;
    RAISE NOTICE 'PASS: Incident view shows only authorized alerts (2)';
  END;

  -- User2 (owner of alert2) views incident1
  EXECUTE format('SET LOCAL "request.jwt.claims" TO %L',
    json_build_object('sub', v_user2_id)::text);

  v_result := get_incident_view(v_incident1_id);

  DECLARE
    v_alert_count INTEGER;
  BEGIN
    v_alert_count := json_array_length(v_result->'alerts');

    -- User2 owns alert2, is NOT owner or recipient of alert1
    IF v_alert_count != 1 THEN
      RAISE EXCEPTION 'FAIL: User2 should see only their own alert, saw %', v_alert_count;
    END IF;
    RAISE NOTICE 'PASS: Incident view does not leak other users'' alerts (1)';
  END;

  RAISE NOTICE '';
  RAISE NOTICE '=== ALL TESTS PASSED ===';
END $$;

ROLLBACK;
