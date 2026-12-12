-- SafeCircle complete schema migration
-- Idempotent: safe to run multiple times

BEGIN;

-- Enable necessary extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Match hosted Supabase while keeping the in-memory test database portable.
DO $install$
BEGIN
  IF EXISTS (SELECT FROM pg_available_extensions WHERE name = 'pg_cron') THEN
    CREATE EXTENSION IF NOT EXISTS pg_cron;
  END IF;
END $install$;

-- ============================================================================
-- TABLES
-- ============================================================================

-- Profiles table (linked to auth.users)
CREATE TABLE IF NOT EXISTS profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('user', 'responder')),
  battery_pct INTEGER CHECK (battery_pct >= 0 AND battery_pct <= 100),
  location_mode TEXT NOT NULL DEFAULT 'simulated' CHECK (location_mode IN ('simulated', 'real')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Trusted contacts
CREATE TABLE IF NOT EXISTS trusted_contacts (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  responder_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  tier TEXT NOT NULL CHECK (tier IN ('primary', 'secondary')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(user_id, responder_id),
  CHECK (user_id != responder_id)
);

-- Incidents (grouping nearby alerts)
CREATE TABLE IF NOT EXISTS incidents (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'resolved')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  resolved_at TIMESTAMPTZ
);

-- Alerts (one per user SOS trigger)
CREATE TABLE IF NOT EXISTS alerts (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  incident_id UUID NOT NULL REFERENCES incidents(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'resolved')),
  sharing BOOLEAN NOT NULL DEFAULT true,
  triggered_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  escalate_at TIMESTAMPTZ NOT NULL,
  escalated_at TIMESTAMPTZ,
  resolved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Ensure only one active alert per user
CREATE UNIQUE INDEX IF NOT EXISTS alerts_user_id_active_unique
  ON alerts(user_id) WHERE status = 'active';

-- Alert recipients (which responders see which alert)
CREATE TABLE IF NOT EXISTS alert_recipients (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  alert_id UUID NOT NULL REFERENCES alerts(id) ON DELETE CASCADE,
  responder_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  tier TEXT NOT NULL CHECK (tier IN ('primary', 'secondary')),
  added_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  added_by TEXT NOT NULL CHECK (added_by IN ('initial', 'escalation')),
  UNIQUE(alert_id, responder_id)
);

-- Location updates (coordinates stored ONLY here)
CREATE TABLE IF NOT EXISTS location_updates (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  alert_id UUID NOT NULL REFERENCES alerts(id) ON DELETE CASCADE,
  lat DOUBLE PRECISION NOT NULL,
  lng DOUBLE PRECISION NOT NULL,
  battery_pct INTEGER NOT NULL CHECK (battery_pct >= 0 AND battery_pct <= 100),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Responder status tracking
CREATE TABLE IF NOT EXISTS responder_status (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  alert_id UUID NOT NULL REFERENCES alerts(id) ON DELETE CASCADE,
  responder_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  status TEXT NOT NULL CHECK (status IN ('acknowledged', 'en_route', 'resolved')),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  simulated_lat DOUBLE PRECISION,
  simulated_lng DOUBLE PRECISION,
  last_advanced_at TIMESTAMPTZ,
  UNIQUE(alert_id, responder_id)
);

-- Notifications (per-responder, per-incident badge)
CREATE TABLE IF NOT EXISTS notifications (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  responder_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  incident_id UUID NOT NULL REFERENCES incidents(id) ON DELETE CASCADE,
  alert_id UUID NOT NULL REFERENCES alerts(id) ON DELETE CASCADE,
  new_person_count INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(responder_id, incident_id)
);

-- Settings
CREATE TABLE IF NOT EXISTS settings (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  escalation_window_seconds INTEGER NOT NULL DEFAULT 30 CHECK (escalation_window_seconds >= 15 AND escalation_window_seconds <= 300),
  incident_radius_m INTEGER NOT NULL DEFAULT 150,
  incident_window_seconds INTEGER NOT NULL DEFAULT 300,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Event log
CREATE TABLE IF NOT EXISTS event_log (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  alert_id UUID REFERENCES alerts(id) ON DELETE CASCADE,
  incident_id UUID REFERENCES incidents(id) ON DELETE CASCADE,
  actor_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
  event_type TEXT NOT NULL,
  message TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================================================
-- INDEXES
-- ============================================================================

CREATE INDEX IF NOT EXISTS idx_profiles_role ON profiles(role);
CREATE INDEX IF NOT EXISTS idx_trusted_contacts_user_id ON trusted_contacts(user_id);
CREATE INDEX IF NOT EXISTS idx_trusted_contacts_responder_id ON trusted_contacts(responder_id);
CREATE INDEX IF NOT EXISTS idx_incidents_status ON incidents(status);
CREATE INDEX IF NOT EXISTS idx_alerts_user_id ON alerts(user_id);
CREATE INDEX IF NOT EXISTS idx_alerts_incident_id ON alerts(incident_id);
CREATE INDEX IF NOT EXISTS idx_alerts_status ON alerts(status);
CREATE INDEX IF NOT EXISTS idx_alerts_escalate_at ON alerts(escalate_at) WHERE status = 'active';
CREATE INDEX IF NOT EXISTS idx_alert_recipients_alert_id ON alert_recipients(alert_id);
CREATE INDEX IF NOT EXISTS idx_alert_recipients_responder_id ON alert_recipients(responder_id);
CREATE INDEX IF NOT EXISTS idx_location_updates_alert_id_created_at ON location_updates(alert_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_responder_status_alert_id ON responder_status(alert_id);
CREATE INDEX IF NOT EXISTS idx_responder_status_responder_id ON responder_status(responder_id);
CREATE INDEX IF NOT EXISTS idx_notifications_responder_id ON notifications(responder_id);
CREATE INDEX IF NOT EXISTS idx_notifications_incident_id ON notifications(incident_id);
CREATE INDEX IF NOT EXISTS idx_event_log_alert_id ON event_log(alert_id);
CREATE INDEX IF NOT EXISTS idx_event_log_incident_id ON event_log(incident_id);
CREATE INDEX IF NOT EXISTS idx_settings_user_id ON settings(user_id);

-- ============================================================================
-- HELPER FUNCTIONS
-- ============================================================================

-- Haversine distance in meters
CREATE OR REPLACE FUNCTION haversine_m(
  lat1 DOUBLE PRECISION,
  lng1 DOUBLE PRECISION,
  lat2 DOUBLE PRECISION,
  lng2 DOUBLE PRECISION
) RETURNS DOUBLE PRECISION
LANGUAGE plpgsql IMMUTABLE
AS $$
DECLARE
  r CONSTANT DOUBLE PRECISION := 6371000; -- Earth radius in meters
  phi1 DOUBLE PRECISION;
  phi2 DOUBLE PRECISION;
  delta_phi DOUBLE PRECISION;
  delta_lambda DOUBLE PRECISION;
  a DOUBLE PRECISION;
  c DOUBLE PRECISION;
BEGIN
  phi1 := radians(lat1);
  phi2 := radians(lat2);
  delta_phi := radians(lat2 - lat1);
  delta_lambda := radians(lng2 - lng1);

  a := sin(delta_phi / 2) * sin(delta_phi / 2) +
       cos(phi1) * cos(phi2) *
       sin(delta_lambda / 2) * sin(delta_lambda / 2);
  c := 2 * atan2(sqrt(a), sqrt(greatest(0, 1 - a)));

  RETURN r * c;
END;
$$;

-- Security definer RLS helper: check if caller owns alert
CREATE OR REPLACE FUNCTION is_alert_owner(p_alert_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_owner_id UUID;
BEGIN
  SELECT user_id INTO v_owner_id FROM alerts WHERE id = p_alert_id;
  RETURN v_owner_id = auth.uid();
END;
$$;

-- Security definer RLS helper: check if caller is recipient
CREATE OR REPLACE FUNCTION is_alert_recipient(p_alert_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM alert_recipients
    WHERE alert_id = p_alert_id AND responder_id = auth.uid()
  );
END;
$$;

-- Security definer RLS helper: check if caller can read location
CREATE OR REPLACE FUNCTION can_read_location(p_alert_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_alert alerts;
BEGIN
  SELECT * INTO v_alert FROM alerts WHERE id = p_alert_id;
  RETURN v_alert.status = 'active'
    AND v_alert.sharing = true
    AND is_alert_recipient(p_alert_id);
END;
$$;

-- Security definer RLS helper: check if caller is a responder
CREATE OR REPLACE FUNCTION is_responder()
RETURNS BOOLEAN
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'responder'
  );
END;
$$;

-- ============================================================================
-- CORE BUSINESS LOGIC FUNCTIONS
-- ============================================================================

-- Create alert (SOS trigger)
CREATE OR REPLACE FUNCTION create_alert(
  p_lat DOUBLE PRECISION,
  p_lng DOUBLE PRECISION,
  p_battery_pct INTEGER
) RETURNS JSON
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_existing_alert alerts;
  v_incident_id UUID;
  v_alert_id UUID;
  v_escalation_window INTEGER;
  v_incident_radius INTEGER;
  v_incident_window INTEGER;
  v_contact RECORD;
  v_found_incident BOOLEAN := false;
  v_candidate RECORD;
  v_latest_pos RECORD;
BEGIN
  -- Verify authenticated
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  -- Advisory lock to prevent race conditions
  PERFORM pg_advisory_xact_lock(hashtext('create_alert_' || v_user_id::text));

  -- Check for existing active alert
  SELECT * INTO v_existing_alert
  FROM alerts
  WHERE user_id = v_user_id AND status = 'active';

  IF v_existing_alert.id IS NOT NULL THEN
    RETURN json_build_object(
      'alert_id', v_existing_alert.id,
      'incident_id', v_existing_alert.incident_id,
      'existing', true
    );
  END IF;

  -- Get settings (user-specific or global defaults)
  SELECT
    COALESCE(s.escalation_window_seconds, 30),
    COALESCE(s.incident_radius_m, 150),
    COALESCE(s.incident_window_seconds, 300)
  INTO v_escalation_window, v_incident_radius, v_incident_window
  FROM settings s
  WHERE s.user_id = v_user_id OR s.user_id IS NULL
  ORDER BY s.user_id NULLS LAST
  LIMIT 1;

  -- Default if no settings exist
  IF v_escalation_window IS NULL THEN
    v_escalation_window := 30;
    v_incident_radius := 150;
    v_incident_window := 300;
  END IF;

  PERFORM pg_advisory_xact_lock(hashtext('safecircle_incident_assignment'));
  -- Find matching incident
  FOR v_candidate IN
    SELECT DISTINCT a.incident_id, a.id as alert_id, a.triggered_at
    FROM alerts a
    WHERE a.status = 'active'
      AND a.sharing = true
      AND a.triggered_at >= now() - (v_incident_window || ' seconds')::interval
  LOOP
    -- Get latest position for this alert
    SELECT lat, lng INTO v_latest_pos
    FROM location_updates
    WHERE alert_id = v_candidate.alert_id
    ORDER BY created_at DESC
    LIMIT 1;

    IF v_latest_pos.lat IS NOT NULL THEN
      -- Check distance
      IF haversine_m(p_lat, p_lng, v_latest_pos.lat, v_latest_pos.lng) <= v_incident_radius THEN
        PERFORM 1 FROM incidents WHERE id = v_candidate.incident_id AND status = 'active' FOR UPDATE;
        CONTINUE WHEN NOT FOUND;
        v_incident_id := v_candidate.incident_id;
        v_found_incident := true;
        EXIT;
      END IF;
    END IF;
  END LOOP;

  -- Create new incident if none found
  IF NOT v_found_incident THEN
    INSERT INTO incidents (status) VALUES ('active')
    RETURNING id INTO v_incident_id;

    INSERT INTO event_log (incident_id, actor_id, event_type, message)
    VALUES (v_incident_id, v_user_id, 'incident_created', 'New incident created');
  END IF;

  -- Create alert
  INSERT INTO alerts (
    user_id,
    incident_id,
    escalate_at
  ) VALUES (
    v_user_id,
    v_incident_id,
    now() + (v_escalation_window || ' seconds')::interval
  )
  RETURNING id INTO v_alert_id;

  -- Insert first location update
  INSERT INTO location_updates (alert_id, lat, lng, battery_pct)
  VALUES (v_alert_id, p_lat, p_lng, p_battery_pct);

  -- Update profile battery
  UPDATE profiles SET battery_pct = p_battery_pct WHERE id = v_user_id;

  -- Add primary contacts as recipients
  FOR v_contact IN
    SELECT responder_id FROM trusted_contacts
    WHERE user_id = v_user_id AND tier = 'primary'
  LOOP
    INSERT INTO alert_recipients (alert_id, responder_id, tier, added_by)
    VALUES (v_alert_id, v_contact.responder_id, 'primary', 'initial')
    ON CONFLICT (alert_id, responder_id) DO NOTHING;

    -- Create or update notification
    INSERT INTO notifications (responder_id, incident_id, alert_id, new_person_count)
    VALUES (v_contact.responder_id, v_incident_id, v_alert_id, 1)
    ON CONFLICT (responder_id, incident_id)
    DO UPDATE SET
      new_person_count = notifications.new_person_count + 1,
      updated_at = now();
  END LOOP;

  INSERT INTO event_log (alert_id, incident_id, actor_id, event_type, message)
  VALUES (v_alert_id, v_incident_id, v_user_id, 'alert_created', 'Alert created and primary contacts notified');

  RETURN json_build_object(
    'alert_id', v_alert_id,
    'incident_id', v_incident_id,
    'existing', false
  );
END;
$$;

-- Grant execute to authenticated users
GRANT EXECUTE ON FUNCTION create_alert TO authenticated;

-- Process escalations (called by pg_cron or a trusted scheduler)
CREATE OR REPLACE FUNCTION process_escalations()
RETURNS JSON
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_alert RECORD;
  v_contact RECORD;
  v_escalated_count INTEGER := 0;
BEGIN
  -- Process alerts ready for escalation
  FOR v_alert IN
    SELECT a.id, a.user_id, a.incident_id
    FROM alerts a
    WHERE a.status = 'active'
      AND a.escalate_at <= now()
      AND a.escalated_at IS NULL
      AND NOT EXISTS (
        SELECT 1 FROM responder_status rs
        WHERE rs.alert_id = a.id
      )
    FOR UPDATE SKIP LOCKED
  LOOP
    -- Add secondary contacts
    FOR v_contact IN
      SELECT responder_id FROM trusted_contacts
      WHERE user_id = v_alert.user_id AND tier = 'secondary'
    LOOP
      INSERT INTO alert_recipients (alert_id, responder_id, tier, added_by)
      VALUES (v_alert.id, v_contact.responder_id, 'secondary', 'escalation')
      ON CONFLICT (alert_id, responder_id) DO NOTHING;

      -- Create or update notification
      INSERT INTO notifications (responder_id, incident_id, alert_id, new_person_count)
      VALUES (v_contact.responder_id, v_alert.incident_id, v_alert.id, 1)
      ON CONFLICT (responder_id, incident_id)
      DO UPDATE SET
        new_person_count = notifications.new_person_count + 1,
        updated_at = now();
    END LOOP;

    -- Mark as escalated
    UPDATE alerts SET escalated_at = now() WHERE id = v_alert.id;

    INSERT INTO event_log (alert_id, incident_id, actor_id, event_type, message)
    VALUES (v_alert.id, v_alert.incident_id, v_alert.user_id, 'escalated', 'Alert escalated to secondary contacts');

    v_escalated_count := v_escalated_count + 1;
  END LOOP;

  RETURN json_build_object('escalated_count', v_escalated_count);
END;
$$;

-- Insert location update
CREATE OR REPLACE FUNCTION insert_location_update(
  p_alert_id UUID,
  p_lat DOUBLE PRECISION,
  p_lng DOUBLE PRECISION,
  p_battery_pct INTEGER
) RETURNS JSON
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_alert alerts;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  -- Get alert and verify ownership
  SELECT * INTO v_alert FROM alerts WHERE id = p_alert_id FOR UPDATE;

  IF v_alert.id IS NULL THEN
    RAISE EXCEPTION 'Alert not found';
  END IF;

  IF v_alert.user_id != v_user_id THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  IF v_alert.status != 'active' THEN
    RAISE EXCEPTION 'Alert is not active';
  END IF;

  IF v_alert.sharing = false THEN
    RAISE EXCEPTION 'Sharing is disabled';
  END IF;

  -- Insert location
  INSERT INTO location_updates (alert_id, lat, lng, battery_pct)
  VALUES (p_alert_id, p_lat, p_lng, p_battery_pct);

  -- Update profile battery
  UPDATE profiles SET battery_pct = p_battery_pct WHERE id = v_user_id;

  RETURN json_build_object('success', true);
END;
$$;

GRANT EXECUTE ON FUNCTION insert_location_update TO authenticated;

-- Set responder status
CREATE OR REPLACE FUNCTION set_responder_status(
  p_alert_id UUID,
  p_status TEXT
) RETURNS JSON
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_responder_id UUID := auth.uid();
  v_alert alerts;
  v_current_status TEXT;
  v_simulated_lat DOUBLE PRECISION;
  v_simulated_lng DOUBLE PRECISION;
  v_user_latest RECORD;
BEGIN
  IF v_responder_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  -- Verify responder is recipient
  IF NOT EXISTS (
    SELECT 1 FROM alert_recipients
    WHERE alert_id = p_alert_id AND responder_id = v_responder_id
  ) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  -- Get alert
  SELECT * INTO v_alert FROM alerts WHERE id = p_alert_id FOR UPDATE;

  IF v_alert.status != 'active' THEN
    RAISE EXCEPTION 'Alert is not active';
  END IF;

  -- Get current status
  SELECT status INTO v_current_status
  FROM responder_status
  WHERE alert_id = p_alert_id AND responder_id = v_responder_id;

  -- Validate state transitions
  IF v_current_status IS NOT NULL THEN
    IF v_current_status = 'acknowledged' AND p_status NOT IN ('en_route') THEN
      RAISE EXCEPTION 'Invalid status transition from acknowledged';
    END IF;
    IF v_current_status = 'en_route' AND p_status NOT IN ('resolved') THEN
      RAISE EXCEPTION 'Invalid status transition from en_route';
    END IF;
    IF v_current_status = 'resolved' THEN
      RAISE EXCEPTION 'Cannot change status after resolved';
    END IF;
  ELSIF p_status != 'acknowledged' THEN
    RAISE EXCEPTION 'First status must be acknowledged';
  END IF;

  -- Get user's latest position for simulated responder start
  IF p_status = 'en_route' AND v_alert.sharing THEN
    SELECT lat, lng INTO v_user_latest
    FROM location_updates
    WHERE alert_id = p_alert_id
    ORDER BY created_at DESC
    LIMIT 1;

    -- Start responder some distance away (simulate: 500m in a random direction)
    v_simulated_lat := v_user_latest.lat + (random() - 0.5) * 0.009; -- ~500m
    v_simulated_lng := v_user_latest.lng + (random() - 0.5) * 0.009;
  END IF;

  -- Insert or update status
  INSERT INTO responder_status (
    alert_id,
    responder_id,
    status,
    simulated_lat,
    simulated_lng,
    last_advanced_at
  )
  VALUES (
    p_alert_id,
    v_responder_id,
    p_status,
    v_simulated_lat,
    v_simulated_lng,
    CASE WHEN p_status = 'en_route' THEN now() ELSE NULL END
  )
  ON CONFLICT (alert_id, responder_id)
  DO UPDATE SET
    status = p_status,
    updated_at = now(),
    simulated_lat = COALESCE(EXCLUDED.simulated_lat, responder_status.simulated_lat),
    simulated_lng = COALESCE(EXCLUDED.simulated_lng, responder_status.simulated_lng),
    last_advanced_at = COALESCE(EXCLUDED.last_advanced_at, responder_status.last_advanced_at);

  INSERT INTO event_log (alert_id, incident_id, actor_id, event_type, message)
  VALUES (
    p_alert_id,
    v_alert.incident_id,
    v_responder_id,
    'responder_status_changed',
    'Responder status changed to ' || p_status
  );

  RETURN json_build_object('success', true, 'status', p_status);
END;
$$;

GRANT EXECUTE ON FUNCTION set_responder_status TO authenticated;

-- Advance responder position (simulated movement)
CREATE OR REPLACE FUNCTION advance_responder_position(p_alert_id UUID)
RETURNS JSON
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_responder_id UUID := auth.uid();
  v_status responder_status;
  v_target RECORD;
  v_distance DOUBLE PRECISION;
  v_elapsed DOUBLE PRECISION;
  v_step DOUBLE PRECISION;
  v_fraction DOUBLE PRECISION;
  v_speed CONSTANT DOUBLE PRECISION := 5.0; -- 5 m/s
BEGIN
  IF v_responder_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  PERFORM 1 FROM alerts WHERE id = p_alert_id AND sharing AND status = 'active'
    AND is_alert_recipient(id) FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Location unavailable'; END IF;

  -- Get responder status
  SELECT * INTO v_status
  FROM responder_status
  WHERE alert_id = p_alert_id AND responder_id = v_responder_id;

  IF v_status.id IS NULL OR v_status.status != 'en_route' THEN
    RAISE EXCEPTION 'Not en route';
  END IF;

  -- Get user's latest position
  SELECT lat, lng INTO v_target
  FROM location_updates
  WHERE alert_id = p_alert_id
  ORDER BY created_at DESC
  LIMIT 1;

  IF v_target.lat IS NULL THEN
    RAISE EXCEPTION 'No target location';
  END IF;

  -- Calculate distance
  v_distance := haversine_m(
    v_status.simulated_lat, v_status.simulated_lng,
    v_target.lat, v_target.lng
  );

  -- Calculate elapsed time
  v_elapsed := EXTRACT(EPOCH FROM (now() - v_status.last_advanced_at));

  -- Calculate step distance
  v_step := v_speed * v_elapsed;

  IF v_step >= v_distance THEN
    -- Arrived
    UPDATE responder_status
    SET simulated_lat = v_target.lat,
        simulated_lng = v_target.lng,
        last_advanced_at = now()
    WHERE alert_id = p_alert_id AND responder_id = v_responder_id;
  ELSE
    -- Move towards target
    v_fraction := v_step / v_distance;
    UPDATE responder_status
    SET simulated_lat = v_status.simulated_lat + (v_target.lat - v_status.simulated_lat) * v_fraction,
        simulated_lng = v_status.simulated_lng + (v_target.lng - v_status.simulated_lng) * v_fraction,
        last_advanced_at = now()
    WHERE alert_id = p_alert_id AND responder_id = v_responder_id;
  END IF;

  RETURN json_build_object('success', true);
END;
$$;

GRANT EXECUTE ON FUNCTION advance_responder_position TO authenticated;

-- Stop sharing
CREATE OR REPLACE FUNCTION stop_sharing(p_alert_id UUID)
RETURNS JSON
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_alert alerts;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  SELECT * INTO v_alert FROM alerts WHERE id = p_alert_id FOR UPDATE;

  IF v_alert.id IS NULL THEN
    RAISE EXCEPTION 'Alert not found';
  END IF;

  IF v_alert.user_id != v_user_id THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  IF v_alert.status != 'active' THEN
    RAISE EXCEPTION 'Alert is not active';
  END IF;

  UPDATE alerts SET sharing = false WHERE id = p_alert_id;

  INSERT INTO event_log (alert_id, incident_id, actor_id, event_type, message)
  VALUES (p_alert_id, v_alert.incident_id, v_user_id, 'sharing_stopped', 'User stopped sharing location');

  RETURN json_build_object('success', true);
END;
$$;

GRANT EXECUTE ON FUNCTION stop_sharing TO authenticated;

-- Resolve alert
CREATE OR REPLACE FUNCTION resolve_alert(p_alert_id UUID)
RETURNS JSON
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_alert alerts;
  v_all_resolved BOOLEAN;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  SELECT * INTO v_alert FROM alerts WHERE id = p_alert_id FOR UPDATE;

  IF v_alert.id IS NULL THEN
    RAISE EXCEPTION 'Alert not found';
  END IF;

  IF v_alert.user_id != v_user_id THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  IF v_alert.status = 'resolved' THEN
    RAISE EXCEPTION 'Alert already resolved';
  END IF;

  -- Resolve alert
  UPDATE alerts
  SET status = 'resolved',
      sharing = false,
      resolved_at = now()
  WHERE id = p_alert_id;

  INSERT INTO event_log (alert_id, incident_id, actor_id, event_type, message)
  VALUES (p_alert_id, v_alert.incident_id, v_user_id, 'alert_resolved', 'Alert resolved by user');

  PERFORM 1 FROM incidents WHERE id = v_alert.incident_id FOR UPDATE;
  -- Check if all alerts in incident are resolved
  SELECT NOT EXISTS (
    SELECT 1 FROM alerts
    WHERE incident_id = v_alert.incident_id AND status = 'active'
  ) INTO v_all_resolved;

  IF v_all_resolved THEN
    UPDATE incidents SET status = 'resolved', resolved_at = now()
    WHERE id = v_alert.incident_id;

    INSERT INTO event_log (incident_id, event_type, message)
    VALUES (v_alert.incident_id, 'incident_resolved', 'All alerts resolved, incident closed');
  END IF;

  RETURN json_build_object('success', true);
END;
$$;

GRANT EXECUTE ON FUNCTION resolve_alert TO authenticated;

-- Get incident view (privacy-respecting aggregate view)
CREATE OR REPLACE FUNCTION get_incident_view(p_incident_id UUID)
RETURNS JSON
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_caller_id UUID := auth.uid();
  v_result JSON;
  v_alerts JSON;
  v_responders JSON;
  v_representative_lat DOUBLE PRECISION;
  v_representative_lng DOUBLE PRECISION;
  v_sum_lat DOUBLE PRECISION := 0;
  v_sum_lng DOUBLE PRECISION := 0;
  v_count INTEGER := 0;
  v_alert RECORD;
  v_latest RECORD;
BEGIN
  IF v_caller_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  -- Build alerts array (only those caller is authorized to see)
  SELECT json_agg(json_build_object(
    'alert_id', a.id,
    'user_id', a.user_id,
    'status', a.status,
    'sharing', a.sharing,
    'triggered_at', a.triggered_at,
    'latest_lat', lu.lat,
    'latest_lng', lu.lng,
    'latest_battery', lu.battery_pct,
    'latest_time', lu.created_at
  ))
  INTO v_alerts
  FROM alerts a
  LEFT JOIN LATERAL (
    SELECT lat, lng, battery_pct, created_at
    FROM location_updates
    WHERE alert_id = a.id
    ORDER BY created_at DESC
    LIMIT 1
  ) lu ON (a.user_id = v_caller_id OR (a.sharing AND a.status = 'active'))
  WHERE a.incident_id = p_incident_id
    AND (a.user_id = v_caller_id OR EXISTS (
      SELECT 1 FROM alert_recipients ar
      WHERE ar.alert_id = a.id AND ar.responder_id = v_caller_id
    ));

  IF v_alerts IS NULL THEN
    RAISE EXCEPTION 'No authorized access to this incident';
  END IF;

  -- Calculate representative location (mean of authorized alerts' latest positions)
  FOR v_alert IN
    SELECT a.id as alert_id
    FROM alerts a
    WHERE a.incident_id = p_incident_id AND (a.user_id = v_caller_id OR (a.sharing AND a.status = 'active'))
      AND (a.user_id = v_caller_id OR EXISTS (
        SELECT 1 FROM alert_recipients ar
        WHERE ar.alert_id = a.id AND ar.responder_id = v_caller_id
      ))
  LOOP
    SELECT lat, lng INTO v_latest
    FROM location_updates
    WHERE alert_id = v_alert.alert_id
    ORDER BY created_at DESC
    LIMIT 1;

    IF v_latest.lat IS NOT NULL THEN
      v_sum_lat := v_sum_lat + v_latest.lat;
      v_sum_lng := v_sum_lng + v_latest.lng;
      v_count := v_count + 1;
    END IF;
  END LOOP;

  IF v_count > 0 THEN
    v_representative_lat := v_sum_lat / v_count;
    v_representative_lng := v_sum_lng / v_count;
  END IF;

  -- Build responders array with distances and ETAs
  SELECT json_agg(json_build_object(
    'responder_id', rs.responder_id,
    'responder_name', p.name,
    'status', rs.status,
    'distance_m', CASE
      WHEN rs.status = 'en_route' AND v_representative_lat IS NOT NULL
      THEN haversine_m(rs.simulated_lat, rs.simulated_lng, v_representative_lat, v_representative_lng)
      ELSE NULL
    END,
    'eta_seconds', CASE
      WHEN rs.status = 'en_route' AND v_representative_lat IS NOT NULL
      THEN ROUND(haversine_m(rs.simulated_lat, rs.simulated_lng, v_representative_lat, v_representative_lng) / 5.0)
      ELSE NULL
    END,
    'updated_at', rs.updated_at
  ))
  INTO v_responders
  FROM responder_status rs
  JOIN profiles p ON p.id = rs.responder_id
  WHERE rs.alert_id IN (
    SELECT a.id FROM alerts a
    WHERE a.incident_id = p_incident_id
      AND (a.user_id = v_caller_id OR EXISTS (
        SELECT 1 FROM alert_recipients ar
        WHERE ar.alert_id = a.id AND ar.responder_id = v_caller_id
      ))
  );

  RETURN json_build_object(
    'incident_id', p_incident_id,
    'alerts', v_alerts,
    'responders', COALESCE(v_responders, '[]'::json),
    'representative_lat', v_representative_lat,
    'representative_lng', v_representative_lng
  );
END;
$$;

GRANT EXECUTE ON FUNCTION get_incident_view TO authenticated;

-- Reset demo (service role only, enforced by RLS)
CREATE OR REPLACE FUNCTION reset_demo()
RETURNS JSON
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE affected uuid[];
BEGIN
  -- Only accounts marked by the server may participate in reset.
  WITH removed AS (
    DELETE FROM alerts a USING auth.users u
    WHERE a.user_id = u.id AND u.raw_app_meta_data->>'safecircle_demo' = 'true'
    RETURNING a.incident_id
  ) SELECT array_agg(DISTINCT incident_id) INTO affected FROM removed;
  DELETE FROM incidents i WHERE i.id = ANY(affected)
    AND NOT EXISTS (SELECT FROM alerts a WHERE a.incident_id = i.id);

  RETURN json_build_object('success', true);
END;
$$;

-- ============================================================================
-- ROW LEVEL SECURITY
-- ============================================================================

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE trusted_contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE incidents ENABLE ROW LEVEL SECURITY;
ALTER TABLE alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE alert_recipients ENABLE ROW LEVEL SECURITY;
ALTER TABLE location_updates ENABLE ROW LEVEL SECURITY;
ALTER TABLE responder_status ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE event_log ENABLE ROW LEVEL SECURITY;

-- Drop existing policies for idempotency
DROP POLICY IF EXISTS profiles_select ON profiles;
DROP POLICY IF EXISTS profiles_update ON profiles;
DROP POLICY IF EXISTS trusted_contacts_select ON trusted_contacts;
DROP POLICY IF EXISTS trusted_contacts_insert ON trusted_contacts;
DROP POLICY IF EXISTS trusted_contacts_delete ON trusted_contacts;
DROP POLICY IF EXISTS incidents_select ON incidents;
DROP POLICY IF EXISTS alerts_select ON alerts;
DROP POLICY IF EXISTS alert_recipients_select ON alert_recipients;
DROP POLICY IF EXISTS location_updates_select ON location_updates;
DROP POLICY IF EXISTS responder_status_select ON responder_status;
DROP POLICY IF EXISTS notifications_select ON notifications;
DROP POLICY IF EXISTS notifications_update ON notifications;
DROP POLICY IF EXISTS settings_select ON settings;
DROP POLICY IF EXISTS settings_insert ON settings;
DROP POLICY IF EXISTS settings_update ON settings;
DROP POLICY IF EXISTS event_log_select ON event_log;

-- Profiles: users see their own, responders visible to all for contact selection
CREATE POLICY profiles_select ON profiles FOR SELECT
  USING (auth.uid() IS NOT NULL AND (id = auth.uid() OR role = 'responder'));

CREATE POLICY profiles_update ON profiles FOR UPDATE
  USING (id = auth.uid());

-- Trusted contacts: users manage their own
CREATE POLICY trusted_contacts_select ON trusted_contacts FOR SELECT
  USING (user_id = auth.uid());

CREATE POLICY trusted_contacts_insert ON trusted_contacts FOR INSERT
  WITH CHECK (user_id = auth.uid() AND EXISTS (SELECT 1 FROM profiles WHERE id = responder_id AND role = 'responder'));

CREATE POLICY trusted_contacts_delete ON trusted_contacts FOR DELETE
  USING (user_id = auth.uid());

-- Incidents: visible through alerts
CREATE POLICY incidents_select ON incidents FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM alerts a
    WHERE a.incident_id = incidents.id
      AND (a.user_id = auth.uid() OR is_alert_recipient(a.id))
  ));

-- Alerts: owners and recipients
CREATE POLICY alerts_select ON alerts FOR SELECT
  USING (user_id = auth.uid() OR is_alert_recipient(id));

-- Alert recipients: visible to alert owner and the recipient themselves
CREATE POLICY alert_recipients_select ON alert_recipients FOR SELECT
  USING (
    responder_id = auth.uid() OR
    EXISTS (SELECT 1 FROM alerts WHERE id = alert_recipients.alert_id AND user_id = auth.uid())
  );

-- Location updates: owner always, recipient only if active and sharing
CREATE POLICY location_updates_select ON location_updates FOR SELECT
  USING (
    EXISTS (SELECT 1 FROM alerts WHERE id = location_updates.alert_id AND user_id = auth.uid())
    OR can_read_location(alert_id)
  );

-- Responder status: recipient can see their own, owner can see all for their alert
CREATE POLICY responder_status_select ON responder_status FOR SELECT
  USING (
    responder_id = auth.uid() OR
    EXISTS (SELECT 1 FROM alerts WHERE id = responder_status.alert_id AND user_id = auth.uid())
  );

-- Notifications: responder sees their own
CREATE POLICY notifications_select ON notifications FOR SELECT
  USING (responder_id = auth.uid());

CREATE POLICY notifications_update ON notifications FOR UPDATE
  USING (responder_id = auth.uid());

-- Settings: users manage their own
CREATE POLICY settings_select ON settings FOR SELECT
  USING (user_id = auth.uid() OR user_id IS NULL);

CREATE POLICY settings_insert ON settings FOR INSERT
  WITH CHECK (user_id = auth.uid());

CREATE POLICY settings_update ON settings FOR UPDATE
  USING (user_id = auth.uid());

-- Event log: visible for incidents/alerts the user can see
CREATE POLICY event_log_select ON event_log FOR SELECT
  USING (
    (alert_id IS NOT NULL AND is_alert_owner(alert_id)) OR
    (alert_id IS NOT NULL AND is_alert_recipient(alert_id)) OR
    (alert_id IS NULL AND incident_id IS NOT NULL AND EXISTS (
      SELECT 1 FROM alerts a
      WHERE a.incident_id = event_log.incident_id
        AND (a.user_id = auth.uid() OR is_alert_recipient(a.id))
    ))
  );

-- ============================================================================
-- REALTIME PUBLICATION
-- ============================================================================

-- Add tables to realtime publication (safe if already added)
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE alerts;
EXCEPTION
  WHEN duplicate_object OR undefined_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE alert_recipients;
EXCEPTION
  WHEN duplicate_object OR undefined_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE location_updates;
EXCEPTION
  WHEN duplicate_object OR undefined_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE responder_status;
EXCEPTION
  WHEN duplicate_object OR undefined_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE notifications;
EXCEPTION
  WHEN duplicate_object OR undefined_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE incidents;
EXCEPTION
  WHEN duplicate_object OR undefined_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE event_log;
EXCEPTION
  WHEN duplicate_object OR undefined_object THEN NULL;
END $$;

-- Set replica identity for tables where revoked access must propagate
ALTER TABLE alerts REPLICA IDENTITY FULL;
ALTER TABLE alert_recipients REPLICA IDENTITY FULL;
ALTER TABLE location_updates REPLICA IDENTITY FULL;
ALTER TABLE responder_status REPLICA IDENTITY FULL;
ALTER TABLE notifications REPLICA IDENTITY FULL;

-- ============================================================================
-- PG_CRON SETUP (wrapped to not fail if extension unavailable or job exists)
-- ============================================================================

DO $$
BEGIN
  -- Try to unschedule if it exists
  BEGIN
    PERFORM cron.unschedule('process-escalations');
  EXCEPTION
    WHEN undefined_table OR undefined_function THEN NULL;
    WHEN OTHERS THEN NULL;
  END;

  -- Try to schedule the escalation processor
  BEGIN
    PERFORM cron.schedule(
      'process-escalations',
      '5 seconds',
      'SELECT public.process_escalations()'
    );
    RAISE NOTICE 'pg_cron job scheduled successfully';
  EXCEPTION
    WHEN undefined_table OR undefined_function THEN
      RAISE NOTICE 'pg_cron not available. Configure an external scheduler.';
    WHEN OTHERS THEN
      RAISE NOTICE 'pg_cron schedule failed: %. Configure an external scheduler.', SQLERRM;
  END;
END $$;


CREATE OR REPLACE FUNCTION public.backend_health() RETURNS json
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp AS $health$
DECLARE scheduled boolean := false;
BEGIN
  IF to_regclass('cron.job') IS NOT NULL THEN
    SELECT EXISTS (SELECT FROM cron.job WHERE jobname = 'process-escalations' AND active)
      INTO scheduled;
  END IF;
  RETURN json_build_object('schema_exists', to_regclass('public.profiles') IS NOT NULL
      AND to_regclass('public.alerts') IS NOT NULL,
    'escalations_function', to_regprocedure('public.process_escalations()') IS NOT NULL,
    'pg_cron_scheduled', scheduled);
END $health$;

CREATE OR REPLACE FUNCTION public.provision_profile() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp AS $profile$
BEGIN
  INSERT INTO profiles(id, name, role)
  VALUES (NEW.id, coalesce(nullif(left(NEW.raw_user_meta_data->>'name', 100), ''), 'User'), 'user')
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END $profile$;
DROP TRIGGER IF EXISTS safecircle_profile ON auth.users;
CREATE TRIGGER safecircle_profile AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.provision_profile();

CREATE OR REPLACE FUNCTION public.clear_simulation() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp AS $clear$
BEGIN
  UPDATE responder_status SET simulated_lat = NULL, simulated_lng = NULL
    WHERE alert_id = NEW.id;
  RETURN NEW;
END $clear$;
DROP TRIGGER IF EXISTS clear_simulation ON alerts;
CREATE TRIGGER clear_simulation AFTER UPDATE OF sharing, status ON alerts
  FOR EACH ROW WHEN (NOT NEW.sharing OR NEW.status <> 'active')
  EXECUTE FUNCTION public.clear_simulation();

ALTER TABLE location_updates DROP CONSTRAINT IF EXISTS valid_coordinates;
ALTER TABLE location_updates ADD CONSTRAINT valid_coordinates
  CHECK (lat BETWEEN -90 AND 90 AND lng BETWEEN -180 AND 180) NOT VALID;

REVOKE ALL ON profiles, trusted_contacts, alerts, alert_recipients, incidents,
  location_updates, responder_status, settings, notifications, event_log FROM PUBLIC, anon, authenticated;
GRANT SELECT ON profiles, trusted_contacts, alerts, alert_recipients, incidents,
  location_updates, responder_status, settings, notifications, event_log TO authenticated;
GRANT ALL ON profiles, trusted_contacts, alerts, alert_recipients, incidents,
  location_updates, responder_status, settings, notifications, event_log TO service_role;
GRANT UPDATE(name, battery_pct, location_mode) ON profiles TO authenticated;
GRANT INSERT(user_id, responder_id, tier), DELETE ON trusted_contacts TO authenticated;
GRANT INSERT(user_id, escalation_window_seconds), UPDATE(escalation_window_seconds) ON settings TO authenticated;
GRANT UPDATE(new_person_count) ON notifications TO authenticated;

REVOKE EXECUTE ON FUNCTION reset_demo(), process_escalations(), backend_health(),
  provision_profile(), clear_simulation() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION reset_demo(), process_escalations(), backend_health() TO service_role;
REVOKE EXECUTE ON FUNCTION create_alert, insert_location_update, set_responder_status,
  advance_responder_position, stop_sharing, resolve_alert, get_incident_view,
  is_alert_owner, is_alert_recipient, can_read_location, is_responder FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION is_alert_owner, is_alert_recipient, can_read_location, is_responder TO authenticated;

COMMIT;
