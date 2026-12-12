// Unified SafeCircle TypeScript types (Backend + Frontend)

export type UserRole = 'user' | 'responder';
export type LocationMode = 'simulated' | 'real';
export type ContactTier = 'primary' | 'secondary';
export type AlertStatus = 'active' | 'resolved';
export type IncidentStatus = 'active' | 'resolved';
export type ResponderStatusType = 'acknowledged' | 'en_route' | 'resolved';
export type ResponderProgressStatus = 'pending' | 'acknowledged' | 'en_route' | 'resolved';
export type AddedBy = 'initial' | 'escalation';

export interface Profile {
  id: string;
  name: string;
  role: UserRole;
  battery_pct: number | null;
  location_mode: LocationMode;
  created_at?: string;
  updated_at?: string;
  email?: string;
  password?: string;
  phoneLabel?: string;
  startLat?: number;
  startLng?: number;
}

export interface TrustedContact {
  id: string;
  user_id: string;
  responder_id: string;
  tier: ContactTier;
  created_at: string;
  responder?: Profile;
}

export interface Incident {
  id: string;
  status: IncidentStatus;
  created_at: string;
  resolved_at: string | null;
  closed_at?: string | null;
}

export interface Alert {
  id: string;
  user_id: string;
  incident_id: string;
  status: AlertStatus;
  sharing: boolean;
  is_sharing_location?: boolean;
  triggered_at: string;
  escalate_at: string;
  escalated_at: string | null;
  resolved_at: string | null;
  created_at?: string;
  profiles?: Profile;
  incidents?: Incident;
}

export interface AlertRecipient {
  id: string;
  alert_id: string;
  responder_id: string;
  tier: ContactTier;
  added_at: string;
  added_by: AddedBy;
  via_escalation?: boolean;
}

export interface LocationUpdate {
  id: string;
  alert_id: string;
  lat: number;
  lng: number;
  battery_pct: number;
  created_at: string;
  user_id?: string;
  recorded_at?: string;
}

export interface ResponderStatus {
  id: string;
  alert_id: string;
  responder_id: string;
  status: ResponderStatusType;
  updated_at: string;
  simulated_lat: number | null;
  simulated_lng: number | null;
  last_advanced_at: string | null;
  current_lat?: number | null;
  current_lng?: number | null;
}

export type ResponderStatusRecord = ResponderStatus;

export interface Notification {
  id: string;
  responder_id: string;
  incident_id: string;
  alert_id: string;
  new_person_count: number;
  created_at: string;
  updated_at: string;
  has_new_person?: boolean;
  last_alert_at?: string;
  read_at?: string | null;
  incidents?: Incident;
  alerts?: Alert;
}

export type NotificationRecord = Notification;

export interface Settings {
  id: string;
  user_id: string | null;
  escalation_window_seconds: number;
  incident_radius_m: number;
  incident_window_seconds: number;
  created_at: string;
  updated_at: string;
}

export interface UserSettings {
  user_id: string;
  escalation_window_sec: number;
  grouping_radius_m: number;
  grouping_window_sec: number;
  location_mode: LocationMode;
}

export interface EventLog {
  id: string;
  alert_id: string | null;
  incident_id: string | null;
  actor_id: string | null;
  event_type: string;
  message: string;
  created_at: string;
  summary?: string;
  profiles?: { name: string } | null;
}

export type EventLogEntry = EventLog;

// RPC Return Types
export interface CreateAlertResult {
  alert_id: string;
  incident_id: string;
  existing: boolean;
}

export interface SuccessResult {
  success: boolean;
}

export interface SetResponderStatusResult {
  success: boolean;
  status: ResponderStatusType;
}

export interface IncidentViewAlert {
  alert_id: string;
  user_id: string;
  status: AlertStatus;
  sharing: boolean;
  triggered_at: string;
  latest_lat: number | null;
  latest_lng: number | null;
  latest_battery: number | null;
  latest_time: string | null;
}

export interface IncidentViewResponder {
  responder_id: string;
  responder_name: string;
  status: ResponderStatusType;
  distance_m: number | null;
  eta_seconds: number | null;
  updated_at: string;
}

export interface IncidentView {
  incident_id: string;
  alerts: IncidentViewAlert[];
  responders: IncidentViewResponder[];
  representative_lat: number | null;
  representative_lng: number | null;
}

// Database schema type for Supabase client
export interface Database {
  public: {
    Tables: {
      profiles: { Row: Profile; Insert: Omit<Profile, 'created_at' | 'updated_at'>; Update: Partial<Omit<Profile, 'id'>> };
      trusted_contacts: { Row: TrustedContact; Insert: Omit<TrustedContact, 'id' | 'created_at'>; Update: Partial<TrustedContact> };
      incidents: { Row: Incident; Insert: Omit<Incident, 'id' | 'created_at'>; Update: Partial<Incident> };
      alerts: { Row: Alert; Insert: Omit<Alert, 'id' | 'created_at'>; Update: Partial<Alert> };
      alert_recipients: { Row: AlertRecipient; Insert: Omit<AlertRecipient, 'id' | 'added_at'>; Update: Partial<AlertRecipient> };
      location_updates: { Row: LocationUpdate; Insert: Omit<LocationUpdate, 'id' | 'created_at'>; Update: Partial<LocationUpdate> };
      responder_status: { Row: ResponderStatus; Insert: Omit<ResponderStatus, 'id' | 'updated_at'>; Update: Partial<ResponderStatus> };
      notifications: { Row: Notification; Insert: Omit<Notification, 'id' | 'created_at' | 'updated_at'>; Update: Partial<Notification> };
      settings: { Row: Settings; Insert: Omit<Settings, 'id' | 'created_at' | 'updated_at'>; Update: Partial<Settings> };
      event_log: { Row: EventLog; Insert: Omit<EventLog, 'id' | 'created_at'>; Update: Partial<EventLog> };
    };
    Functions: {
      create_alert: { Args: { p_lat: number; p_lng: number; p_battery_pct: number }; Returns: CreateAlertResult };
      process_escalations: { Args: Record<string, never>; Returns: { escalated_count: number } };
      insert_location_update: { Args: { p_alert_id: string; p_lat: number; p_lng: number; p_battery_pct: number }; Returns: SuccessResult };
      set_responder_status: { Args: { p_alert_id: string; p_status: ResponderStatusType }; Returns: SetResponderStatusResult };
      stop_sharing: { Args: { p_alert_id: string }; Returns: SuccessResult };
      resolve_alert: { Args: { p_alert_id: string }; Returns: SuccessResult };
      advance_responder_position: { Args: { p_alert_id: string }; Returns: SuccessResult };
      get_incident_view: { Args: { p_incident_id: string }; Returns: IncidentView };
      reset_demo: { Args: Record<string, never>; Returns: SuccessResult };
      haversine_m: { Args: { lat1: number; lng1: number; lat2: number; lng2: number }; Returns: number };
    };
  };
}
