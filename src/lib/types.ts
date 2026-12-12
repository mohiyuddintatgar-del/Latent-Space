export type UserRole = 'user' | 'responder';

export type ContactTier = 'primary' | 'secondary';

export type IncidentStatus = 'open' | 'closed';

export type AlertStatus = 'active' | 'resolved';

export type ResponderProgressStatus =
  | 'pending'
  | 'acknowledged'
  | 'en_route'
  | 'resolved';

export type LocationMode = 'simulated' | 'real';

export interface Profile {
  id: string;
  name: string;
  email: string;
  password: string;
  role: UserRole;
  phoneLabel: string;
  startLat: number;
  startLng: number;
}

export interface TrustedContact {
  id: string;
  user_id: string;
  contact_id: string;
  tier: ContactTier;
  created_at: string;
}

export interface Incident {
  id: string;
  status: IncidentStatus;
  created_at: string;
  closed_at: string | null;
}

export interface Alert {
  id: string;
  user_id: string;
  incident_id: string;
  status: AlertStatus;
  is_sharing_location: boolean;
  triggered_at: string;
  escalate_at: string;
  escalated_at: string | null;
  resolved_at: string | null;
}

export interface AlertRecipient {
  id: string;
  alert_id: string;
  responder_id: string;
  tier: ContactTier;
  added_at: string;
  via_escalation: boolean;
}

export interface LocationUpdate {
  id: string;
  alert_id: string;
  user_id: string;
  lat: number;
  lng: number;
  battery_pct: number;
  recorded_at: string;
}

export interface ResponderStatusRecord {
  id: string;
  alert_id: string;
  responder_id: string;
  status: ResponderProgressStatus;
  current_lat: number | null;
  current_lng: number | null;
  updated_at: string;
}

export interface NotificationRecord {
  id: string;
  responder_id: string;
  incident_id: string;
  has_new_person: boolean;
  last_alert_at: string;
  read_at: string | null;
}

export interface UserSettings {
  user_id: string;
  escalation_window_sec: number; // 15 - 300, default 30
  grouping_radius_m: number; // default 150
  grouping_window_sec: number; // default 300 (5 min)
  location_mode: LocationMode;
}

export type EventType =
  | 'sos_triggered'
  | 'incident_created'
  | 'incident_joined'
  | 'escalated'
  | 'responder_acknowledged'
  | 'responder_en_route'
  | 'responder_resolved'
  | 'sharing_stopped'
  | 'sharing_resumed'
  | 'alert_resolved'
  | 'incident_closed'
  | 'contact_updated'
  | 'demo_reset';

export interface EventLogEntry {
  id: string;
  user_id: string;
  actor_id: string;
  alert_id: string | null;
  incident_id: string | null;
  event_type: EventType;
  summary: string;
  created_at: string;
}

export interface DemoDatabase {
  version: number;
  profiles: Profile[];
  trusted_contacts: TrustedContact[];
  incidents: Incident[];
  alerts: Alert[];
  alert_recipients: AlertRecipient[];
  location_updates: LocationUpdate[];
  responder_status: ResponderStatusRecord[];
  notifications: NotificationRecord[];
  settings: UserSettings[];
  event_log: EventLogEntry[];
}
