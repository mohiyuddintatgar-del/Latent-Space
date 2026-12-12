-- Run against the disposable database in scripts/test-db.mjs.
BEGIN;
SET LOCAL plpgsql.check_asserts = on;
INSERT INTO auth.users(id, raw_app_meta_data)
VALUES ('00000000-0000-0000-0000-000000000001', '{"safecircle_demo":true}'),
       ('00000000-0000-0000-0000-000000000002', '{}'),
       ('00000000-0000-0000-0000-000000000003', '{}'),
       ('00000000-0000-0000-0000-000000000004', '{}');
UPDATE profiles SET role = 'responder' WHERE right(id::text,1) IN ('2','3');
SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';
INSERT INTO trusted_contacts(user_id, responder_id, tier)
VALUES (auth.uid(),'00000000-0000-0000-0000-000000000002','primary'),
       (auth.uid(),'00000000-0000-0000-0000-000000000003','secondary');
DO $$
BEGIN
  ASSERT NOT has_function_privilege('anon','reset_demo()', 'EXECUTE');
  ASSERT NOT has_function_privilege('authenticated','process_escalations()', 'EXECUTE');
  ASSERT NOT has_column_privilege('profiles','role','UPDATE');
  ASSERT NOT (create_alert(10,20,90)->>'existing')::boolean;
  ASSERT (create_alert(10,20,90)->>'existing')::boolean;
  ASSERT (SELECT count(*) FROM alert_recipients) = 1;
END $$;
SET LOCAL request.jwt.claim.sub = '00000000-0000-0000-0000-000000000003';
DO $$ BEGIN ASSERT NOT EXISTS (SELECT FROM alerts); END $$;
RESET ROLE;
UPDATE alerts SET escalate_at = now() - interval '1 second';
SET LOCAL ROLE service_role;
DO $$ BEGIN
  ASSERT (backend_health()->>'schema_exists')::boolean;
  ASSERT NOT EXISTS (SELECT FROM alerts WHERE escalated_at IS NOT NULL);
  ASSERT (process_escalations()->>'escalated_count')::int = 1;
  ASSERT (process_escalations()->>'escalated_count')::int = 0;
  ASSERT (SELECT count(*) FROM alert_recipients) = 2;
  ASSERT (SELECT sum(new_person_count) FROM notifications) = 2;
END $$;
SET LOCAL ROLE authenticated;
DO $$ DECLARE a alerts; BEGIN
  SELECT * INTO STRICT a FROM alerts;
  ASSERT (SELECT count(*) FROM location_updates) = 1;
  PERFORM set_responder_status(a.id,'acknowledged');
  PERFORM set_responder_status(a.id,'en_route');
  PERFORM advance_responder_position(a.id);
END $$;
SET LOCAL request.jwt.claim.sub = '00000000-0000-0000-0000-000000000004';
DO $$ BEGIN
  ASSERT NOT EXISTS (SELECT FROM alerts);
  INSERT INTO trusted_contacts(user_id, responder_id, tier)
    VALUES (auth.uid(), '00000000-0000-0000-0000-000000000002', 'primary');
  PERFORM create_alert(10,20,80);
  ASSERT (SELECT count(*) FROM incidents) = 1;
END $$;
SET LOCAL request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';
SELECT insert_location_update(id,10,20,80) FROM alerts;
DO $$ BEGIN ASSERT (SELECT count(*) FROM location_updates) = 2; END $$;
SELECT stop_sharing(id) FROM alerts;
DO $$ BEGIN
  BEGIN
    PERFORM insert_location_update(id,10,20,80) FROM alerts;
    ASSERT false, 'Unexpected location write after sharing stopped';
  EXCEPTION WHEN raise_exception THEN
    ASSERT SQLERRM = 'Sharing is disabled';
  END;
END $$;
SET LOCAL request.jwt.claim.sub = '00000000-0000-0000-0000-000000000002';
SELECT set_responder_status(id, 'acknowledged') FROM alerts WHERE sharing;
RESET ROLE;
DO $$ BEGIN ASSERT (SELECT count(*) FROM incidents) = 1; END $$;
UPDATE alerts SET escalate_at = now() - interval '1 second' WHERE sharing;
SELECT process_escalations();
DO $$ BEGIN ASSERT NOT EXISTS (SELECT FROM alerts WHERE sharing AND escalated_at IS NOT NULL); END $$;
SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub = '00000000-0000-0000-0000-000000000003';
DO $$ DECLARE view_data json; BEGIN
  ASSERT NOT EXISTS (SELECT FROM location_updates);
  SELECT get_incident_view(incident_id) INTO STRICT view_data FROM alerts;
  ASSERT view_data->'alerts'->0->>'latest_lat' IS NULL;
  ASSERT view_data->>'representative_lat' IS NULL;
  ASSERT NOT EXISTS (SELECT FROM responder_status WHERE simulated_lat IS NOT NULL);
END $$;
SET LOCAL ROLE service_role;
SELECT reset_demo();
DO $$ BEGIN
  ASSERT (SELECT count(*) FROM alerts) = 1;
  ASSERT (SELECT count(*) FROM incidents) = 1;
END $$;
SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub = '00000000-0000-0000-0000-000000000004';
SELECT resolve_alert(id) FROM alerts;
DO $$ BEGIN ASSERT (SELECT status FROM incidents) = 'resolved'; END $$;
ROLLBACK;
