import { createInitialDemoDatabase, DEMO_PASSWORD } from './demo-seed';
import {
  haversineMeters,
  moveTowards,
  RESPONDER_SPEED_MPS,
} from './geo';
import {
  Alert,
  AlertRecipient,
  ContactTier,
  DemoDatabase,
  EventLogEntry,
  EventType,
  Incident,
  LocationMode,
  LocationUpdate,
  NotificationRecord,
  Profile,
  ResponderProgressStatus,
  ResponderStatusRecord,
  UserSettings,
} from './types';

const DB_STORAGE_KEY = 'safecircle_demo_db_v1';
const SESSION_USER_KEY = 'safecircle_session_user_id';
const SYNC_CHANNEL_NAME = 'safecircle_demo_sync';

function uid(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

let channel: BroadcastChannel | null = null;
function getChannel(): BroadcastChannel | null {
  if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') {
    return null;
  }
  if (!channel) {
    channel = new BroadcastChannel(SYNC_CHANNEL_NAME);
  }
  return channel;
}

export function notifyDemoSync(): void {
  if (typeof window === 'undefined') return;
  try {
    getChannel()?.postMessage({ type: 'db_updated', at: Date.now() });
    window.dispatchEvent(new CustomEvent('safecircle:db-updated'));
  } catch {
    // Ignore broadcast errors in restricted contexts
  }
}

export function subscribeDemoSync(callback: () => void): () => void {
  if (typeof window === 'undefined') return () => {};

  const ch = getChannel();
  const onMessage = () => callback();
  const onStorage = (e: StorageEvent) => {
    if (e.key === DB_STORAGE_KEY) {
      callback();
    }
  };
  const onCustom = () => callback();

  ch?.addEventListener('message', onMessage);
  window.addEventListener('storage', onStorage);
  window.addEventListener('safecircle:db-updated', onCustom);

  return () => {
    ch?.removeEventListener('message', onMessage);
    window.removeEventListener('storage', onStorage);
    window.removeEventListener('safecircle:db-updated', onCustom);
  };
}

export function loadDemoDatabase(): DemoDatabase {
  if (typeof window === 'undefined') {
    return createInitialDemoDatabase();
  }
  try {
    const raw = window.localStorage.getItem(DB_STORAGE_KEY);
    if (!raw) {
      const initial = createInitialDemoDatabase();
      window.localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(initial));
      return initial;
    }
    const parsed = JSON.parse(raw) as DemoDatabase;
    if (!parsed || !Array.isArray(parsed.profiles) || parsed.profiles.length === 0) {
      const initial = createInitialDemoDatabase();
      window.localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(initial));
      return initial;
    }
    return parsed;
  } catch {
    const initial = createInitialDemoDatabase();
    return initial;
  }
}

export function saveDemoDatabase(db: DemoDatabase): DemoDatabase {
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(db));
    notifyDemoSync();
  }
  return db;
}

function mutateDatabase(
  mutator: (draft: DemoDatabase) => void
): DemoDatabase {
  const current = loadDemoDatabase();
  const draft: DemoDatabase = JSON.parse(JSON.stringify(current));
  mutator(draft);
  return saveDemoDatabase(draft);
}

// ---------- Per-Tab Session (sessionStorage) ----------

export function getSessionUserId(): string | null {
  if (typeof window === 'undefined') return null;
  return window.sessionStorage.getItem(SESSION_USER_KEY);
}

export function setSessionUserId(userId: string): void {
  if (typeof window === 'undefined') return;
  window.sessionStorage.setItem(SESSION_USER_KEY, userId);
  window.dispatchEvent(new CustomEvent('safecircle:session-updated'));
}

export function clearSessionUserId(): void {
  if (typeof window === 'undefined') return;
  window.sessionStorage.removeItem(SESSION_USER_KEY);
  window.dispatchEvent(new CustomEvent('safecircle:session-updated'));
}

export function authenticateDemoUser(
  email: string,
  password: string
): { profile: Profile | null; error?: string } {
  const db = loadDemoDatabase();
  const normalized = email.trim().toLowerCase();
  const profile = db.profiles.find(
    (p) => p.email.toLowerCase() === normalized
  );
  if (!profile) {
    return { profile: null, error: 'No demo account found for that email.' };
  }
  if (password !== profile.password && password !== DEMO_PASSWORD) {
    return {
      profile: null,
      error: `Invalid password. Use "${DEMO_PASSWORD}" for all demo accounts.`,
    };
  }
  setSessionUserId(profile.id);
  return { profile };
}

export function resetDemoDatabase(): DemoDatabase {
  const fresh = createInitialDemoDatabase(new Date().toISOString());
  return saveDemoDatabase(fresh);
}

// ---------- Event Logging ----------

function appendEvent(
  db: DemoDatabase,
  entry: Omit<EventLogEntry, 'id' | 'created_at'>
): void {
  db.event_log.unshift({
    id: uid('evt'),
    created_at: new Date().toISOString(),
    ...entry,
  });
}

// ---------- Settings & Contacts ----------

export function getUserSettings(db: DemoDatabase, userId: string): UserSettings {
  return (
    db.settings.find((s) => s.user_id === userId) ?? {
      user_id: userId,
      escalation_window_sec: 30,
      grouping_radius_m: 150,
      grouping_window_sec: 300,
      location_mode: 'simulated',
    }
  );
}

export function updateUserSettings(
  userId: string,
  patch: Partial<Omit<UserSettings, 'user_id'>>
): DemoDatabase {
  return mutateDatabase((db) => {
    const existing = db.settings.find((s) => s.user_id === userId);
    const clampedEscalation =
      patch.escalation_window_sec !== undefined
        ? Math.min(300, Math.max(15, Math.round(patch.escalation_window_sec)))
        : undefined;
    const clampedRadius =
      patch.grouping_radius_m !== undefined
        ? Math.min(2000, Math.max(25, Math.round(patch.grouping_radius_m)))
        : undefined;
    const clampedWindow =
      patch.grouping_window_sec !== undefined
        ? Math.min(1800, Math.max(30, Math.round(patch.grouping_window_sec)))
        : undefined;

    if (existing) {
      if (clampedEscalation !== undefined)
        existing.escalation_window_sec = clampedEscalation;
      if (clampedRadius !== undefined)
        existing.grouping_radius_m = clampedRadius;
      if (clampedWindow !== undefined)
        existing.grouping_window_sec = clampedWindow;
      if (patch.location_mode !== undefined)
        existing.location_mode = patch.location_mode;
    } else {
      db.settings.push({
        user_id: userId,
        escalation_window_sec: clampedEscalation ?? 30,
        grouping_radius_m: clampedRadius ?? 150,
        grouping_window_sec: clampedWindow ?? 300,
        location_mode: patch.location_mode ?? ('simulated' as LocationMode),
      });
    }
  });
}

export function upsertTrustedContact(
  userId: string,
  contactId: string,
  tier: ContactTier
): DemoDatabase {
  return mutateDatabase((db) => {
    const responder = db.profiles.find(
      (p) => p.id === contactId && p.role === 'responder'
    );
    if (!responder) return;

    const existing = db.trusted_contacts.find(
      (tc) => tc.user_id === userId && tc.contact_id === contactId
    );
    if (existing) {
      existing.tier = tier;
      appendEvent(db, {
        user_id: userId,
        actor_id: userId,
        alert_id: null,
        incident_id: null,
        event_type: 'contact_updated',
        summary: `Updated ${responder.name} to ${tier.toUpperCase()} trusted contact.`,
      });
    } else {
      db.trusted_contacts.push({
        id: uid('tc'),
        user_id: userId,
        contact_id: contactId,
        tier,
        created_at: new Date().toISOString(),
      });
      appendEvent(db, {
        user_id: userId,
        actor_id: userId,
        alert_id: null,
        incident_id: null,
        event_type: 'contact_updated',
        summary: `Added ${responder.name} as ${tier.toUpperCase()} trusted contact.`,
      });
    }
  });
}

export function removeTrustedContact(
  userId: string,
  trustedContactId: string
): DemoDatabase {
  return mutateDatabase((db) => {
    const target = db.trusted_contacts.find(
      (tc) => tc.id === trustedContactId && tc.user_id === userId
    );
    if (!target) return;
    const responder = db.profiles.find((p) => p.id === target.contact_id);
    db.trusted_contacts = db.trusted_contacts.filter(
      (tc) => tc.id !== trustedContactId
    );
    appendEvent(db, {
      user_id: userId,
      actor_id: userId,
      alert_id: null,
      incident_id: null,
      event_type: 'contact_updated',
      summary: `Removed ${responder?.name ?? 'contact'} from trusted circle.`,
    });
  });
}

// ---------- Latest Location Helpers ----------

export function getLatestLocationForAlert(
  db: DemoDatabase,
  alertId: string
): LocationUpdate | null {
  let latest: LocationUpdate | null = null;
  for (const loc of db.location_updates) {
    if (loc.alert_id !== alertId) continue;
    if (!latest || loc.recorded_at >= latest.recorded_at) {
      latest = loc;
    }
  }
  return latest;
}

// ---------- Notification Upsert Helper (unique per responder_id + incident_id) ----------

function upsertIncidentNotification(
  db: DemoDatabase,
  responderId: string,
  incidentId: string,
  nowIso: string
): void {
  const existing = db.notifications.find(
    (n) => n.responder_id === responderId && n.incident_id === incidentId
  );
  if (existing) {
    existing.has_new_person = true;
    existing.last_alert_at = nowIso;
    existing.read_at = null;
  } else {
    db.notifications.push({
      id: uid('notif'),
      responder_id: responderId,
      incident_id: incidentId,
      has_new_person: false,
      last_alert_at: nowIso,
      read_at: null,
    });
  }
}

// ---------- SOS / Alert Creation with Incident Grouping ----------

export function createAlert(params: {
  userId: string;
  lat: number;
  lng: number;
  batteryPct: number;
}): { db: DemoDatabase; alertId: string } {
  let createdAlertId = '';

  const nextDb = mutateDatabase((db) => {
    // Rule 1: Only one active alert per user; ignore double taps
    const existingActive = db.alerts.find(
      (a) => a.user_id === params.userId && a.status === 'active'
    );
    if (existingActive) {
      createdAlertId = existingActive.id;
      return;
    }

    const userProfile = db.profiles.find((p) => p.id === params.userId);
    const userSettings = getUserSettings(db, params.userId);
    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const escalateAtIso = new Date(
      nowMs + userSettings.escalation_window_sec * 1000
    ).toISOString();

    // Multi-user incident grouping:
    // Join an open incident if within grouping_radius_m (default 150m) of ANY active member's latest position
    // AND within grouping_window_sec (default 300s) of that member's trigger time.
    let matchedIncidentId: string | null = null;
    for (const inc of db.incidents) {
      if (inc.status !== 'open') continue;
      const activeMembers = db.alerts.filter(
        (a) => a.incident_id === inc.id && a.status === 'active'
      );
      for (const member of activeMembers) {
        const triggerDiffSec =
          Math.abs(nowMs - new Date(member.triggered_at).getTime()) / 1000;
        if (triggerDiffSec > userSettings.grouping_window_sec) continue;
        const memberLoc = getLatestLocationForAlert(db, member.id);
        if (!memberLoc) continue;
        const dist = haversineMeters(
          params.lat,
          params.lng,
          memberLoc.lat,
          memberLoc.lng
        );
        if (dist <= userSettings.grouping_radius_m) {
          matchedIncidentId = inc.id;
          break;
        }
      }
      if (matchedIncidentId) break;
    }

    const joinedExisting = matchedIncidentId !== null;
    if (!matchedIncidentId) {
      const newIncident: Incident = {
        id: uid('inc'),
        status: 'open',
        created_at: nowIso,
        closed_at: null,
      };
      db.incidents.unshift(newIncident);
      matchedIncidentId = newIncident.id;
    }

    const newAlert: Alert = {
      id: uid('alert'),
      user_id: params.userId,
      incident_id: matchedIncidentId,
      status: 'active',
      is_sharing_location: true,
      triggered_at: nowIso,
      escalate_at: escalateAtIso,
      escalated_at: null,
      resolved_at: null,
    };
    db.alerts.unshift(newAlert);
    createdAlertId = newAlert.id;

    // Initial telemetry
    db.location_updates.push({
      id: uid('loc'),
      alert_id: newAlert.id,
      user_id: params.userId,
      lat: params.lat,
      lng: params.lng,
      battery_pct: Math.max(1, Math.min(100, Math.round(params.batteryPct))),
      recorded_at: nowIso,
    });

    // Add ONLY primary contacts initially (secondary are added only upon escalation)
    const primaryContacts = db.trusted_contacts.filter(
      (tc) => tc.user_id === params.userId && tc.tier === 'primary'
    );
    for (const tc of primaryContacts) {
      const recipient: AlertRecipient = {
        id: uid('rec'),
        alert_id: newAlert.id,
        responder_id: tc.contact_id,
        tier: 'primary',
        added_at: nowIso,
        via_escalation: false,
      };
      db.alert_recipients.push(recipient);

      const respStatus: ResponderStatusRecord = {
        id: uid('rs'),
        alert_id: newAlert.id,
        responder_id: tc.contact_id,
        status: 'pending',
        current_lat: null,
        current_lng: null,
        updated_at: nowIso,
      };
      db.responder_status.push(respStatus);

      upsertIncidentNotification(db, tc.contact_id, matchedIncidentId, nowIso);
    }

    const userName = userProfile?.name ?? 'User';
    appendEvent(db, {
      user_id: params.userId,
      actor_id: params.userId,
      alert_id: newAlert.id,
      incident_id: matchedIncidentId,
      event_type: 'sos_triggered',
      summary: `${userName} triggered an SOS alert (escalation in ${userSettings.escalation_window_sec}s).`,
    });

    appendEvent(db, {
      user_id: params.userId,
      actor_id: params.userId,
      alert_id: newAlert.id,
      incident_id: matchedIncidentId,
      event_type: joinedExisting ? 'incident_joined' : 'incident_created',
      summary: joinedExisting
        ? `${userName}'s SOS grouped into nearby active incident.`
        : `New incident opened for ${userName}'s SOS.`,
    });
  });

  return { db: nextDb, alertId: createdAlertId };
}

// ---------- Telemetry ----------

export function recordLocationUpdate(params: {
  alertId: string;
  userId: string;
  lat: number;
  lng: number;
  batteryPct: number;
}): DemoDatabase {
  return mutateDatabase((db) => {
    const alert = db.alerts.find(
      (a) => a.id === params.alertId && a.user_id === params.userId
    );
    if (!alert || alert.status !== 'active' || !alert.is_sharing_location) {
      return;
    }

    db.location_updates.push({
      id: uid('loc'),
      alert_id: alert.id,
      user_id: params.userId,
      lat: Number(params.lat.toFixed(6)),
      lng: Number(params.lng.toFixed(6)),
      battery_pct: Math.max(1, Math.min(100, Math.round(params.batteryPct))),
      recorded_at: new Date().toISOString(),
    });
  });
}

// ---------- Idempotent Escalation Processor ----------

export function processEscalations(): DemoDatabase {
  const current = loadDemoDatabase();
  const nowMs = Date.now();

  const candidates = current.alerts.filter((a) => {
    if (a.status !== 'active' || a.escalated_at !== null) return false;
    if (nowMs < new Date(a.escalate_at).getTime()) return false;
    const statuses = current.responder_status.filter(
      (rs) => rs.alert_id === a.id
    );
    const anyAcked = statuses.some((rs) => rs.status !== 'pending');
    return !anyAcked;
  });

  if (candidates.length === 0) {
    return current;
  }

  return mutateDatabase((db) => {
    const nowIso = new Date().toISOString();
    const checkNowMs = Date.now();

    for (const candidate of candidates) {
      const alert = db.alerts.find((a) => a.id === candidate.id);
      if (!alert || alert.status !== 'active' || alert.escalated_at !== null) {
        continue;
      }
      if (checkNowMs < new Date(alert.escalate_at).getTime()) continue;

      const statuses = db.responder_status.filter(
        (rs) => rs.alert_id === alert.id
      );
      if (statuses.some((rs) => rs.status !== 'pending')) continue;

      // Mark escalated idempotently
      alert.escalated_at = nowIso;

      const secondaryContacts = db.trusted_contacts.filter(
        (tc) => tc.user_id === alert.user_id && tc.tier === 'secondary'
      );

      const addedNames: string[] = [];
      for (const tc of secondaryContacts) {
        const alreadyRecipient = db.alert_recipients.some(
          (r) => r.alert_id === alert.id && r.responder_id === tc.contact_id
        );
        if (!alreadyRecipient) {
          db.alert_recipients.push({
            id: uid('rec'),
            alert_id: alert.id,
            responder_id: tc.contact_id,
            tier: 'secondary',
            added_at: nowIso,
            via_escalation: true,
          });
        }

        const alreadyStatus = db.responder_status.some(
          (rs) => rs.alert_id === alert.id && rs.responder_id === tc.contact_id
        );
        if (!alreadyStatus) {
          db.responder_status.push({
            id: uid('rs'),
            alert_id: alert.id,
            responder_id: tc.contact_id,
            status: 'pending',
            current_lat: null,
            current_lng: null,
            updated_at: nowIso,
          });
        }

        upsertIncidentNotification(db, tc.contact_id, alert.incident_id, nowIso);
        const respProfile = db.profiles.find((p) => p.id === tc.contact_id);
        if (respProfile) addedNames.push(respProfile.name);
      }

      const owner = db.profiles.find((p) => p.id === alert.user_id);
      appendEvent(db, {
        user_id: alert.user_id,
        actor_id: alert.user_id,
        alert_id: alert.id,
        incident_id: alert.incident_id,
        event_type: 'escalated',
        summary:
          addedNames.length > 0
            ? `No primary acknowledgment in time — escalated ${owner?.name ?? 'user'}'s SOS to secondary contacts (${addedNames.join(', ')}).`
            : `Escalation window elapsed for ${owner?.name ?? 'user'}'s SOS (no secondary contacts configured).`,
      });
    }
  });
}

// ---------- Responder Status & En-Route Movement ----------

export function updateResponderStatus(params: {
  alertId: string;
  responderId: string;
  status: Exclude<ResponderProgressStatus, 'pending'>;
}): DemoDatabase {
  return mutateDatabase((db) => {
    const isRecipient = db.alert_recipients.some(
      (r) =>
        r.alert_id === params.alertId && r.responder_id === params.responderId
    );
    if (!isRecipient) return;

    const alert = db.alerts.find((a) => a.id === params.alertId);
    if (!alert) return;

    const rs = db.responder_status.find(
      (r) =>
        r.alert_id === params.alertId && r.responder_id === params.responderId
    );
    const responderProfile = db.profiles.find(
      (p) => p.id === params.responderId
    );
    const ownerProfile = db.profiles.find((p) => p.id === alert.user_id);
    const nowIso = new Date().toISOString();

    if (rs) {
      rs.status = params.status;
      rs.updated_at = nowIso;
      if (
        params.status === 'en_route' &&
        (rs.current_lat === null || rs.current_lng === null) &&
        responderProfile
      ) {
        rs.current_lat = responderProfile.startLat;
        rs.current_lng = responderProfile.startLng;
      }
    } else {
      db.responder_status.push({
        id: uid('rs'),
        alert_id: params.alertId,
        responder_id: params.responderId,
        status: params.status,
        current_lat:
          params.status === 'en_route' && responderProfile
            ? responderProfile.startLat
            : null,
        current_lng:
          params.status === 'en_route' && responderProfile
            ? responderProfile.startLng
            : null,
        updated_at: nowIso,
      });
    }

    const eventMap: Record<
      Exclude<ResponderProgressStatus, 'pending'>,
      EventType
    > = {
      acknowledged: 'responder_acknowledged',
      en_route: 'responder_en_route',
      resolved: 'responder_resolved',
    };

    const labelMap: Record<
      Exclude<ResponderProgressStatus, 'pending'>,
      string
    > = {
      acknowledged: 'acknowledged',
      en_route: 'is en route to',
      resolved: 'marked resolved for',
    };

    appendEvent(db, {
      user_id: alert.user_id,
      actor_id: params.responderId,
      alert_id: alert.id,
      incident_id: alert.incident_id,
      event_type: eventMap[params.status],
      summary: `${responderProfile?.name ?? 'Responder'} ${labelMap[params.status]} ${ownerProfile?.name ?? 'user'}'s SOS.`,
    });
  });
}

/**
 * Advances any responder currently `en_route` toward the user's latest location at ~5 m/s.
 */
export function tickEnRouteResponders(
  responderIdFilter?: string,
  elapsedSec = 3
): DemoDatabase {
  const current = loadDemoDatabase();
  const activeEnRoute = current.responder_status.filter((rs) => {
    if (rs.status !== 'en_route') return false;
    if (responderIdFilter && rs.responder_id !== responderIdFilter) return false;
    const alert = current.alerts.find((a) => a.id === rs.alert_id);
    return Boolean(alert && alert.status === 'active' && alert.is_sharing_location);
  });

  if (activeEnRoute.length === 0) return current;

  return mutateDatabase((db) => {
    const stepMeters = RESPONDER_SPEED_MPS * elapsedSec;
    const nowIso = new Date().toISOString();

    for (const item of activeEnRoute) {
      const rs = db.responder_status.find((r) => r.id === item.id);
      if (!rs || rs.status !== 'en_route') continue;

      const alert = db.alerts.find((a) => a.id === rs.alert_id);
      if (!alert || alert.status !== 'active' || !alert.is_sharing_location) {
        continue;
      }

      const target = getLatestLocationForAlert(db, alert.id);
      if (!target) continue;

      const respProfile = db.profiles.find((p) => p.id === rs.responder_id);
      const fromLat = rs.current_lat ?? respProfile?.startLat ?? target.lat;
      const fromLng = rs.current_lng ?? respProfile?.startLng ?? target.lng;

      const moved = moveTowards(
        fromLat,
        fromLng,
        target.lat,
        target.lng,
        stepMeters
      );
      rs.current_lat = moved.lat;
      rs.current_lng = moved.lng;
      rs.updated_at = nowIso;
    }
  });
}

export function markIncidentNotificationRead(
  responderId: string,
  incidentId: string
): DemoDatabase {
  return mutateDatabase((db) => {
    const notif = db.notifications.find(
      (n) => n.responder_id === responderId && n.incident_id === incidentId
    );
    if (notif) {
      notif.has_new_person = false;
      notif.read_at = new Date().toISOString();
    }
  });
}

// ---------- User Resolution & Location Sharing Controls ----------

export function stopSharingLocation(
  alertId: string,
  userId: string
): DemoDatabase {
  return mutateDatabase((db) => {
    const alert = db.alerts.find(
      (a) => a.id === alertId && a.user_id === userId && a.status === 'active'
    );
    if (!alert || !alert.is_sharing_location) return;
    alert.is_sharing_location = false;
    const owner = db.profiles.find((p) => p.id === userId);
    appendEvent(db, {
      user_id: userId,
      actor_id: userId,
      alert_id: alert.id,
      incident_id: alert.incident_id,
      event_type: 'sharing_stopped',
      summary: `${owner?.name ?? 'User'} stopped sharing live location (alert remains active).`,
    });
  });
}

export function resumeSharingLocation(
  alertId: string,
  userId: string
): DemoDatabase {
  return mutateDatabase((db) => {
    const alert = db.alerts.find(
      (a) => a.id === alertId && a.user_id === userId && a.status === 'active'
    );
    if (!alert || alert.is_sharing_location) return;
    alert.is_sharing_location = true;
    const owner = db.profiles.find((p) => p.id === userId);
    appendEvent(db, {
      user_id: userId,
      actor_id: userId,
      alert_id: alert.id,
      incident_id: alert.incident_id,
      event_type: 'sharing_resumed',
      summary: `${owner?.name ?? 'User'} resumed sharing live location.`,
    });
  });
}

export function resolveAlert(alertId: string, userId: string): DemoDatabase {
  return mutateDatabase((db) => {
    const alert = db.alerts.find(
      (a) => a.id === alertId && a.user_id === userId && a.status === 'active'
    );
    if (!alert) return;
    const nowIso = new Date().toISOString();
    alert.status = 'resolved';
    alert.is_sharing_location = false;
    alert.resolved_at = nowIso;

    const owner = db.profiles.find((p) => p.id === userId);
    appendEvent(db, {
      user_id: userId,
      actor_id: userId,
      alert_id: alert.id,
      incident_id: alert.incident_id,
      event_type: 'alert_resolved',
      summary: `${owner?.name ?? 'User'} marked themselves safe and resolved the SOS.`,
    });

    // Incident closes ONLY when ALL member alerts are resolved
    const incidentAlerts = db.alerts.filter(
      (a) => a.incident_id === alert.incident_id
    );
    const allResolved = incidentAlerts.every((a) => a.status === 'resolved');
    if (allResolved) {
      const incident = db.incidents.find((i) => i.id === alert.incident_id);
      if (incident && incident.status === 'open') {
        incident.status = 'closed';
        incident.closed_at = nowIso;
        appendEvent(db, {
          user_id: userId,
          actor_id: userId,
          alert_id: alert.id,
          incident_id: incident.id,
          event_type: 'incident_closed',
          summary: 'All alerts in incident resolved — incident closed.',
        });
      }
    }
  });
}

// ---------- Strict Authorized Projection Selectors ----------

export interface AuthorizedMemberAlertView {
  alert: Alert;
  userProfile: Pick<Profile, 'id' | 'name' | 'phoneLabel'>;
  recipient: AlertRecipient;
  myStatus: ResponderStatusRecord | null;
  latestLocation: LocationUpdate | null; // null if not active or not sharing!
  trail: LocationUpdate[]; // empty if not active or not sharing!
  distanceMeters: number | null;
  etaText: string | null;
}

export interface AuthorizedIncidentCardView {
  incident: Incident;
  notification: NotificationRecord | null;
  members: AuthorizedMemberAlertView[];
  representativeLocation: { lat: number; lng: number } | null;
}

/**
 * Returns ONLY incidents & alerts the responder is explicitly authorized to see
 * via `alert_recipients`. Never reveals unauthorized alerts' names, counts, or coordinates.
 * Coordinates are stripped immediately when `alert.status !== 'active'` or `!alert.is_sharing_location`.
 */
export function getAuthorizedResponderIncidents(
  db: DemoDatabase,
  responderId: string
): AuthorizedIncidentCardView[] {
  const myRecipients = db.alert_recipients.filter(
    (r) => r.responder_id === responderId
  );
  if (myRecipients.length === 0) return [];

  const recipientByAlertId = new Map<string, AlertRecipient>();
  for (const r of myRecipients) {
    recipientByAlertId.set(r.alert_id, r);
  }

  const authorizedAlerts = db.alerts.filter((a) =>
    recipientByAlertId.has(a.id)
  );

  const incidentIds = Array.from(
    new Set(authorizedAlerts.map((a) => a.incident_id))
  );

  const cards: AuthorizedIncidentCardView[] = [];
  const responderProfile = db.profiles.find((p) => p.id === responderId);

  for (const incId of incidentIds) {
    const incident = db.incidents.find((i) => i.id === incId);
    if (!incident) continue;

    const incAlerts = authorizedAlerts.filter((a) => a.incident_id === incId);
    const members: AuthorizedMemberAlertView[] = incAlerts.map((alert) => {
      const owner = db.profiles.find((p) => p.id === alert.user_id);
      const recipient = recipientByAlertId.get(alert.id)!;
      const myStatus =
        db.responder_status.find(
          (rs) => rs.alert_id === alert.id && rs.responder_id === responderId
        ) ?? null;

      // Privacy rule: Responder reads location_updates ONLY while alert is active AND sharing!
      const canReadCoords =
        alert.status === 'active' && alert.is_sharing_location;

      const trail = canReadCoords
        ? db.location_updates
            .filter((loc) => loc.alert_id === alert.id)
            .sort((a, b) => a.recorded_at.localeCompare(b.recorded_at))
        : [];
      const latestLocation =
        canReadCoords && trail.length > 0 ? trail[trail.length - 1] : null;

      let distanceMeters: number | null = null;
      let etaText: string | null = null;
      if (latestLocation) {
        const respLat =
          myStatus?.current_lat ?? responderProfile?.startLat ?? null;
        const respLng =
          myStatus?.current_lng ?? responderProfile?.startLng ?? null;
        if (respLat !== null && respLng !== null) {
          distanceMeters = haversineMeters(
            respLat,
            respLng,
            latestLocation.lat,
            latestLocation.lng
          );
          const secs = Math.max(
            0,
            Math.round(distanceMeters / RESPONDER_SPEED_MPS)
          );
          etaText =
            secs < 60
              ? `~${secs}s`
              : `~${Math.floor(secs / 60)}m ${secs % 60}s`;
        }
      }

      return {
        alert,
        userProfile: {
          id: owner?.id ?? alert.user_id,
          name: owner?.name ?? 'User',
          phoneLabel: owner?.phoneLabel ?? '',
        },
        recipient,
        myStatus,
        latestLocation,
        trail,
        distanceMeters,
        etaText,
      };
    });

    // Representative location = mean of latest positions ONLY from authorized, sharing alerts
    const visiblePoints = members
      .map((m) => m.latestLocation)
      .filter((loc): loc is LocationUpdate => loc !== null);

    const representativeLocation =
      visiblePoints.length > 0
        ? {
            lat: Number(
              (
                visiblePoints.reduce((sum, p) => sum + p.lat, 0) /
                visiblePoints.length
              ).toFixed(6)
            ),
            lng: Number(
              (
                visiblePoints.reduce((sum, p) => sum + p.lng, 0) /
                visiblePoints.length
              ).toFixed(6)
            ),
          }
        : null;

    const notification =
      db.notifications.find(
        (n) => n.responder_id === responderId && n.incident_id === incId
      ) ?? null;

    cards.push({
      incident,
      notification,
      members,
      representativeLocation,
    });
  }

  // Open incidents first, newest first
  cards.sort((a, b) => {
    if (a.incident.status !== b.incident.status) {
      return a.incident.status === 'open' ? -1 : 1;
    }
    return b.incident.created_at.localeCompare(a.incident.created_at);
  });

  return cards;
}

/**
 * Returns event_log entries visible to the current viewer.
 */
export function getVisibleEventLog(
  db: DemoDatabase,
  viewer: Profile
): EventLogEntry[] {
  if (viewer.role === 'user') {
    return db.event_log.filter(
      (e) => e.user_id === viewer.id || e.actor_id === viewer.id
    );
  }
  const authorizedAlertIds = new Set(
    db.alert_recipients
      .filter((r) => r.responder_id === viewer.id)
      .map((r) => r.alert_id)
  );
  return db.event_log.filter(
    (e) =>
      e.actor_id === viewer.id ||
      (e.alert_id !== null && authorizedAlertIds.has(e.alert_id)) ||
      e.event_type === 'demo_reset'
  );
}
