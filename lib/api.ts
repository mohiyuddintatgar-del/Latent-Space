// SafeCircle Supabase API Client Layer
// Wraps all Supabase RPC calls and table operations with error handling and typing

import { supabase } from '@/lib/supabase/browser';
import type {
  Profile,
  TrustedContact,
  Incident,
  Alert,
  AlertRecipient,
  LocationUpdate,
  ResponderStatus,
  Notification,
  Settings,
  EventLog,
  CreateAlertResult,
  SuccessResult,
  SetResponderStatusResult,
  IncidentView,
} from '@/lib/types';

// Helper for wrapping API calls and mapping errors
async function handleApiCall<T>(
  apiFn: () => Promise<{ data: T | null; error: any }>
): Promise<{ data: T | null; error: string | null }> {
  try {
    const { data, error } = await apiFn();
    if (error) {
      console.error('API Error:', error);
      let message = error.message || 'An unexpected error occurred';

      // Friendly message mapping
      if (message.includes('Sharing is disabled')) {
        message = 'Location sharing is disabled for this alert.';
      } else if (message.includes('Invalid status transition')) {
        message = 'Invalid responder status transition.';
      } else if (message.includes('Not authorized')) {
        message = 'You are not authorized to perform this action.';
      } else if (message.includes('Alert is not active')) {
        message = 'This alert is no longer active.';
      } else if (message.includes('Not authenticated')) {
        message = 'Please sign in to continue.';
      }

      return { data: null, error: message };
    }
    return { data, error: null };
  } catch (err) {
    console.error('API Exception:', err);
    return {
      data: null,
      error: err instanceof Error ? err.message : 'Network error occurred',
    };
  }
}

// ============================================================================
// AUTHENTICATION & PROFILES
// ============================================================================

const SESSION_USER_KEY = 'safecircle_session_user_id';

export function getSessionUserId(): string | null {
  if (typeof window === 'undefined') return null;
  return window.sessionStorage.getItem(SESSION_USER_KEY);
}

export function setSessionUserId(userId: string): void {
  if (typeof window === 'undefined') return;
  window.sessionStorage.setItem(SESSION_USER_KEY, userId);
}

export function clearSessionUserId(): void {
  if (typeof window === 'undefined') return;
  window.sessionStorage.removeItem(SESSION_USER_KEY);
}

export async function signInPersona(email: string, password: string): Promise<{ profile: Profile | null; error: string | null }> {

  const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (authError || !authData.user) {
    return { profile: null, error: authError?.message || 'Failed to sign in' };
  }



  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', authData.user.id)
    .single();

  if (profileError || !profile) {
    return { profile: null, error: profileError?.message || 'Profile not found' };
  }

  setSessionUserId(authData.user.id);
  return { profile, error: null };
}

export async function signOutPersona(): Promise<void> {
  await supabase.auth.signOut();
  clearSessionUserId();
}

export async function getCurrentProfile(): Promise<Profile | null> {
  const userId = getSessionUserId();
  if (!userId) return null;

  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .single();

  if (error || !data) return null;
  return data;
}

// ============================================================================
// ALERTS & INCIDENTS (RPC)
// ============================================================================

export async function createAlert(lat: number, lng: number, batteryPct: number) {
  return handleApiCall<CreateAlertResult>(async () => {
    return supabase.rpc('create_alert', {
      p_lat: lat,
      p_lng: lng,
      p_battery_pct: batteryPct,
    });
  });
}

export async function insertLocationUpdate(alertId: string, lat: number, lng: number, batteryPct: number) {
  return handleApiCall<SuccessResult>(async () => {
    return supabase.rpc('insert_location_update', {
      p_alert_id: alertId,
      p_lat: lat,
      p_lng: lng,
      p_battery_pct: batteryPct,
    });
  });
}

export async function setResponderStatus(alertId: string, status: 'acknowledged' | 'en_route' | 'resolved') {
  return handleApiCall<SetResponderStatusResult>(async () => {
    return supabase.rpc('set_responder_status', {
      p_alert_id: alertId,
      p_status: status,
    });
  });
}

export async function advanceResponderPosition(alertId: string) {
  return handleApiCall<SuccessResult>(async () => {
    return supabase.rpc('advance_responder_position', {
      p_alert_id: alertId,
    });
  });
}

export async function stopSharing(alertId: string) {
  return handleApiCall<SuccessResult>(async () => {
    return supabase.rpc('stop_sharing', {
      p_alert_id: alertId,
    });
  });
}

export async function resolveAlert(alertId: string) {
  return handleApiCall<SuccessResult>(async () => {
    return supabase.rpc('resolve_alert', {
      p_alert_id: alertId,
    });
  });
}

export async function getIncidentView(incidentId: string) {
  return handleApiCall<IncidentView>(async () => {
    return supabase.rpc('get_incident_view', {
      p_incident_id: incidentId,
    });
  });
}

// ============================================================================
// TRUSTED CONTACTS & SETTINGS
// ============================================================================

export async function getTrustedContacts(userId: string) {
  const { data, error } = await supabase
    .from('trusted_contacts')
    .select('*, responder:profiles!trusted_contacts_responder_id_fkey(*)')
    .eq('user_id', userId);

  if (error) return { data: null, error: error.message };
  return { data, error: null };
}

export async function addTrustedContact(userId: string, responderId: string, tier: 'primary' | 'secondary') {
  const { data, error } = await supabase
    .from('trusted_contacts')
    .insert({ user_id: userId, responder_id: responderId, tier })
    .select()
    .single();

  if (error) return { data: null, error: error.message };
  return { data, error: null };
}

export async function removeTrustedContact(contactId: string) {
  const { error } = await supabase
    .from('trusted_contacts')
    .delete()
    .eq('id', contactId);

  return { success: !error, error: error?.message || null };
}

export async function getAllResponders() {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('role', 'responder');

  if (error) return { data: null, error: error.message };
  return { data, error: null };
}

export async function getUserSettings(userId: string) {
  const { data, error } = await supabase
    .from('settings')
    .select('*')
    .or(`user_id.eq.${userId},user_id.is.null`)
    .order('user_id', { ascending: false, nullsFirst: false })
    .limit(1)
    .single();

  if (error && error.code !== 'PGRST116') {
    return { data: null, error: error.message };
  }
  return { data, error: null };
}

export async function updateUserSettings(userId: string, settings: { escalation_window_seconds: number }) {
  const updated = await supabase.from('settings').update(settings).eq('user_id', userId).select();
  if (updated.error || updated.data.length) {
    return { data: updated.data?.[0] ?? null, error: updated.error?.message ?? null };
  }
  const { data, error } = await supabase
    .from('settings')
    .insert({ user_id: userId, ...settings })
    .select()
    .single();

  if (error) return { data: null, error: error.message };
  return { data, error: null };
}

// ============================================================================
// QUERIES FOR ACTIVE ALERTS & RESPONDER INBOX
// ============================================================================

export async function getActiveAlertForUser(userId: string) {
  const { data, error } = await supabase
    .from('alerts')
    .select('*, incidents(*)')
    .eq('user_id', userId)
    .eq('status', 'active')
    .single();

  if (error && error.code !== 'PGRST116') {
    return { data: null, error: error.message };
  }
  return { data, error: null };
}

export async function getResponderNotifications(responderId: string) {
  const { data, error } = await supabase
    .from('notifications')
    .select('*, incidents!inner(status)')
    .eq('incidents.status', 'active')
    .eq('responder_id', responderId)
    .order('updated_at', { ascending: false });

  if (error) return { data: null, error: error.message };
  return { data, error: null };
}

export async function getResponderStatus(alertId: string, responderId: string) {
  const { data, error } = await supabase
    .from('responder_status')
    .select('*')
    .eq('alert_id', alertId)
    .eq('responder_id', responderId)
    .single();

  if (error && error.code !== 'PGRST116') {
    return { data: null, error: error.message };
  }
  return { data, error: null };
}

export async function getEventLog(alertId?: string, incidentId?: string) {
  let query = supabase.from('event_log').select('*, profiles:actor_id(name)').order('created_at', { ascending: false }).limit(50);

  if (alertId) query = query.eq('alert_id', alertId);
  else if (incidentId) query = query.eq('incident_id', incidentId);

  const { data, error } = await query;
  if (error) return { data: null, error: error.message };
  return { data, error: null };
}
