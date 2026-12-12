// SafeCircle TypeScript types

export type UserRole = 'user' | 'responder';
export type LocationMode = 'simulated' | 'real';
export type ContactTier = 'primary' | 'secondary';
export type AlertStatus = 'active' | 'resolved';
export type IncidentStatus = 'active' | 'resolved';
export type ResponderStatusType = 'acknowledged' | 'en_route' | 'resolved';
export type AddedBy = 'initial' | 'escalation';

export type Profile = {
  id: string;
  name: string;
  role: UserRole;
  battery_pct: number | null;
  location_mode: LocationMode;
  created_at: string;
  updated_at: string;
}

export type TrustedContact = {
  id: string;
  user_id: string;
  responder_id: string;
  tier: ContactTier;
  created_at: string;
}

export type Incident = {
  id: string;
  status: IncidentStatus;
  created_at: string;
  resolved_at: string | null;
}

export type Alert = {
  id: string;
  user_id: string;
  incident_id: string;
  status: AlertStatus;
  sharing: boolean;
  triggered_at: string;
  escalate_at: string;
  escalated_at: string | null;
  resolved_at: string | null;
  created_at: string;
}

export type AlertRecipient = {
  id: string;
  alert_id: string;
  responder_id: string;
  tier: ContactTier;
  added_at: string;
  added_by: AddedBy;
}

export type LocationUpdate = {
  id: string;
  alert_id: string;
  lat: number;
  lng: number;
  battery_pct: number;
  created_at: string;
}

export type ResponderStatus = {
  id: string;
  alert_id: string;
  responder_id: string;
  status: ResponderStatusType;
  updated_at: string;
  simulated_lat: number | null;
  simulated_lng: number | null;
  last_advanced_at: string | null;
}

export type Notification = {
  id: string;
  responder_id: string;
  incident_id: string;
  alert_id: string;
  new_person_count: number;
  created_at: string;
  updated_at: string;
}

export type Settings = {
  id: string;
  user_id: string | null;
  escalation_window_seconds: number;
  incident_radius_m: number;
  incident_window_seconds: number;
  created_at: string;
  updated_at: string;
}

export type EventLog = {
  id: string;
  alert_id: string | null;
  incident_id: string | null;
  actor_id: string | null;
  event_type: string;
  message: string;
  created_at: string;
}

// RPC function return types
export type CreateAlertResult = {
  alert_id: string;
  incident_id: string;
  existing: boolean;
}

export type ProcessEscalationsResult = {
  escalated_count: number;
}

export type SuccessResult = {
  success: boolean;
}

export type SetResponderStatusResult = {
  success: boolean;
  status: ResponderStatusType;
}

export type IncidentViewAlert = {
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

export type IncidentViewResponder = {
  responder_id: string;
  responder_name: string;
  status: ResponderStatusType;
  distance_m: number | null;
  eta_seconds: number | null;
  updated_at: string;
}

export type IncidentView = {
  incident_id: string;
  alerts: IncidentViewAlert[];
  responders: IncidentViewResponder[];
  representative_lat: number | null;
  representative_lng: number | null;
}

// Database schema type for Supabase client
export type Database = {
  public: {
    Tables: {
      profiles: {
        Relationships: [];
        Row: Profile;
        Insert: Omit<Profile, 'created_at' | 'updated_at'>;
        Update: Partial<Omit<Profile, 'id' | 'created_at' | 'updated_at'>>;
      };
      trusted_contacts: {
        Relationships: [];
        Row: TrustedContact;
        Insert: Omit<TrustedContact, 'id' | 'created_at'>;
        Update: Partial<Omit<TrustedContact, 'id' | 'created_at'>>;
      };
      incidents: {
        Relationships: [];
        Row: Incident;
        Insert: Omit<Incident, 'id' | 'created_at'>;
        Update: Partial<Omit<Incident, 'id' | 'created_at'>>;
      };
      alerts: {
        Relationships: [];
        Row: Alert;
        Insert: Omit<Alert, 'id' | 'created_at'>;
        Update: Partial<Omit<Alert, 'id' | 'created_at'>>;
      };
      alert_recipients: {
        Relationships: [];
        Row: AlertRecipient;
        Insert: Omit<AlertRecipient, 'id' | 'added_at'>;
        Update: Partial<Omit<AlertRecipient, 'id' | 'added_at'>>;
      };
      location_updates: {
        Relationships: [];
        Row: LocationUpdate;
        Insert: Omit<LocationUpdate, 'id' | 'created_at'>;
        Update: Partial<Omit<LocationUpdate, 'id' | 'created_at'>>;
      };
      responder_status: {
        Relationships: [];
        Row: ResponderStatus;
        Insert: Omit<ResponderStatus, 'id' | 'updated_at'>;
        Update: Partial<Omit<ResponderStatus, 'id' | 'updated_at'>>;
      };
      notifications: {
        Relationships: [];
        Row: Notification;
        Insert: Omit<Notification, 'id' | 'created_at' | 'updated_at'>;
        Update: Partial<Omit<Notification, 'id' | 'created_at' | 'updated_at'>>;
      };
      settings: {
        Relationships: [];
        Row: Settings;
        Insert: Pick<Settings, 'user_id' | 'escalation_window_seconds'>;
        Update: Partial<Omit<Settings, 'id' | 'created_at' | 'updated_at'>>;
      };
      event_log: {
        Relationships: [];
        Row: EventLog;
        Insert: Omit<EventLog, 'id' | 'created_at'>;
        Update: Partial<Omit<EventLog, 'id' | 'created_at'>>;
      };
    };
    Views: Record<never, never>;
    Functions: {
      backend_health: {
        Args: Record<string, never>;
        Returns: { schema_exists: boolean; escalations_function: boolean; pg_cron_scheduled: boolean };
      };
      create_alert: {
        Args: { p_lat: number; p_lng: number; p_battery_pct: number };
        Returns: CreateAlertResult;
      };
      process_escalations: {
        Args: Record<string, never>;
        Returns: ProcessEscalationsResult;
      };
      insert_location_update: {
        Args: { p_alert_id: string; p_lat: number; p_lng: number; p_battery_pct: number };
        Returns: SuccessResult;
      };
      set_responder_status: {
        Args: { p_alert_id: string; p_status: ResponderStatusType };
        Returns: SetResponderStatusResult;
      };
      stop_sharing: {
        Args: { p_alert_id: string };
        Returns: SuccessResult;
      };
      resolve_alert: {
        Args: { p_alert_id: string };
        Returns: SuccessResult;
      };
      advance_responder_position: {
        Args: { p_alert_id: string };
        Returns: SuccessResult;
      };
      get_incident_view: {
        Args: { p_incident_id: string };
        Returns: IncidentView;
      };
      reset_demo: {
        Args: Record<string, never>;
        Returns: SuccessResult;
      };
      haversine_m: {
        Args: { lat1: number; lng1: number; lat2: number; lng2: number };
        Returns: number;
      };
    };
  };
}
