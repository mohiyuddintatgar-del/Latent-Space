// User Home Page (/app)
'use client';

import React, { useEffect, useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import {
  getCurrentProfile,
  getActiveAlertForUser,
  createAlert,
  getTrustedContacts,
  getUserSettings,
  updateUserSettings,
  signOutPersona,
} from '@/lib/api';
import { BatteryChip } from '@/components/battery-chip';
import { SimulationBadge } from '@/components/simulation-badge';
import { ConnectionChip } from '@/components/connection-chip';
import { StatusPill } from '@/components/status-pill';
import { BottomSheet } from '@/components/bottom-sheet';
import { BottomNav } from '@/components/bottom-nav';
import { Toast } from '@/components/toast';
import { Shield, Users, Settings, LogOut, Plus, MapPin, AlertCircle, X } from 'lucide-react';
import type { Profile, Settings as SettingsType } from '@/lib/types';

export default function UserHomePage() {
  const router = useRouter();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [contacts, setContacts] = useState<any[]>([]);
  const [settings, setSettings] = useState<Pick<SettingsType, 'escalation_window_seconds' | 'incident_radius_m'>>({ escalation_window_seconds: 30, incident_radius_m: 150 });
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [battery, setBattery] = useState(95);
  const [locationMode, setLocationMode] = useState<'simulated' | 'real'>('simulated');

  // SOS Countdown state
  const [countdownActive, setCountdownActive] = useState(false);
  const [countdownRemaining, setCountdownRemaining] = useState(5);
  const countdownIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const startTimeRef = useRef<number | null>(null);

  useEffect(() => {
    async function load() {
      const user = await getCurrentProfile();
      if (!user) {
        router.push('/login');
        return;
      }
      if (user.role === 'responder') {
        router.push('/responder');
        return;
      }
      setProfile(user);
      setBattery(user.battery_pct || 95);

      const { data: activeAlert } = await getActiveAlertForUser(user.id);
      if (activeAlert) {
        router.push('/alert');
        return;
      }

      const { data: contactsData } = await getTrustedContacts(user.id);
      if (contactsData) setContacts(contactsData);

      const { data: settingsData } = await getUserSettings(user.id);
      if (settingsData) setSettings(settingsData);

      setLoading(false);
    }
    load();
    return () => { if (countdownIntervalRef.current) clearInterval(countdownIntervalRef.current); };
  }, [router]);

  // Start SOS countdown (timestamp-based)
  const handleStartSOS = () => {
    if (countdownActive || startTimeRef.current) return;
    setCountdownActive(true);
    setCountdownRemaining(5);
    startTimeRef.current = Date.now();

    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      navigator.vibrate(100);
    }

    countdownIntervalRef.current = setInterval(() => {
      if (!startTimeRef.current) return;
      const elapsed = Math.floor((Date.now() - startTimeRef.current) / 1000);
      const remaining = Math.max(0, 5 - elapsed);
      setCountdownRemaining(remaining);

      if (typeof navigator !== 'undefined' && navigator.vibrate) {
        navigator.vibrate(50);
      }

      if (remaining === 0) {
        if (countdownIntervalRef.current) clearInterval(countdownIntervalRef.current);
        triggerSOSCompletion();
      }
    }, 1000);
  };

  const handleCancelSOS = () => {
    if (countdownIntervalRef.current) clearInterval(countdownIntervalRef.current);
    setCountdownActive(false);
    setCountdownRemaining(5);
    startTimeRef.current = null;
    setToast('SOS cancelled. Nothing created in database.');
  };

  const triggerSOSCompletion = async () => {
    if (!profile) return;
    setLoading(true);
    let lat = 15.3647;
    let lng = 75.1240;

    if (locationMode === 'real') {
      try {
        const pos = await new Promise<GeolocationPosition>((resolve, reject) => {
          navigator.geolocation.getCurrentPosition(resolve, reject, { timeout: 5000 });
        });
        lat = pos.coords.latitude;
        lng = pos.coords.longitude;
      } catch (err) {
        setLoading(false);
        setCountdownActive(false);
        startTimeRef.current = null;
        setToast('GPS unavailable. Select simulated location to continue.');
        return;
      }
    }

    const { data, error } = await createAlert(lat, lng, battery);
    setLoading(false);

    if (error || !data) {
      startTimeRef.current = null;
      setToast(error || 'Failed to trigger SOS');
      setCountdownActive(false);
      return;
    }

    sessionStorage.setItem('location-mode-' + data.alert_id, locationMode);
    router.push('/alert');
  };

  const handleSignOut = async () => {
    await signOutPersona();
    router.push('/login');
  };

  if (loading || !profile) {
    return (
      <div className="min-h-screen bg-[#F7F7F4] dark:bg-[#0B1020] text-slate-100 flex items-center justify-center">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-rose-500" />
      </div>
    );
  }

  return (
    <main className="min-h-screen bg-[#F7F7F4] dark:bg-[#0B1020] text-[#0B1F33] dark:text-slate-100 p-6 max-w-md mx-auto flex flex-col justify-between">
      {toast && <Toast message={toast} type="info" onClose={() => setToast(null)} />}

      <div>
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-rose-500/10 dark:bg-rose-500/20 text-[#D7263D] font-bold flex items-center justify-center text-lg">
              {profile.name[0]}
            </div>
            <div>
              <h2 className="font-extrabold text-lg">Hello, {profile.name}</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">Personal Emergency SOS</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <BatteryChip pct={battery} />
          </div>
        </div>

        <div className="flex items-center justify-between mb-6">
          <ConnectionChip />
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowSettings(true)}
              aria-label="Open settings"
              className="p-3 rounded-xl bg-white dark:bg-[#141B30] border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-300 min-w-[48px] min-h-[48px] flex items-center justify-center shadow-sm"
            >
              <Settings className="w-5 h-5" />
            </button>
            <button
              onClick={handleSignOut}
              aria-label="Sign out"
              className="p-3 rounded-xl bg-white dark:bg-[#141B30] border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-300 min-w-[48px] min-h-[48px] flex items-center justify-center shadow-sm"
            >
              <LogOut className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Location Mode Toggle */}
        <div className="flex items-center justify-between bg-white dark:bg-[#141B30] border border-slate-200 dark:border-white/10 rounded-2xl p-4 mb-6 shadow-sm">
          <span className="text-sm font-bold flex items-center gap-2">
            <MapPin className="w-4 h-4 text-blue-500" /> Location Mode
          </span>
          <div className="flex bg-slate-100 dark:bg-[#0B1020] p-1 rounded-xl">
            <button
              onClick={() => setLocationMode('simulated')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all min-h-[36px] ${
                locationMode === 'simulated' ? 'bg-[#2563EB] text-white shadow' : 'text-slate-500'
              }`}
            >
              Simulated
            </button>
            <button
              onClick={() => setLocationMode('real')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all min-h-[36px] ${
                locationMode === 'real' ? 'bg-[#2563EB] text-white shadow' : 'text-slate-500'
              }`}
            >
              Real GPS
            </button>
          </div>
        </div>

        {/* Huge Central SOS Button */}
        <div className="relative flex flex-col items-center justify-center my-8">
          <div className="absolute w-[280px] h-[280px] rounded-full bg-rose-500/10 animate-ping pointer-events-none" />
          <button
            onClick={handleStartSOS}
            aria-label="Trigger SOS Emergency"
            className="w-[220px] h-[220px] rounded-full bg-gradient-to-tr from-[#D7263D] to-rose-600 text-white flex flex-col items-center justify-center shadow-[0_0_50px_rgba(215,38,61,0.5)] active:scale-95 transition-transform cursor-pointer focus:outline-none focus:ring-4 focus:ring-rose-500/50"
          >
            <AlertCircle className="w-14 h-14 mb-2 animate-bounce" />
            <span className="text-3xl font-extrabold tracking-wider">SOS</span>
            <span className="text-xs font-semibold uppercase tracking-widest text-rose-100 mt-1">Tap to Alert</span>
          </button>
        </div>

        {/* Trusted Circle Section */}
        <div className="mt-8">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold text-slate-700 dark:text-slate-300 flex items-center gap-2">
              <Users className="w-4 h-4 text-blue-500" /> Your Trusted Circle
            </h3>
            <button
              onClick={() => router.push('/contacts')}
              className="text-xs text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1 font-semibold min-h-[44px] items-center px-2"
            >
              <Plus className="w-3.5 h-3.5" /> Manage Contacts
            </button>
          </div>

          <div className="flex gap-3 overflow-x-auto pb-2 scrollbar-none">
            {contacts.map((c) => (
              <div
                key={c.id}
                className="min-w-[150px] p-4 rounded-2xl bg-white dark:bg-[#141B30] border border-slate-200 dark:border-white/10 flex flex-col justify-between shadow-sm"
              >
                <div>
                  <h4 className="font-bold text-sm mb-0.5">{c.responder?.name || 'Responder'}</h4>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 capitalize">{c.responder?.role}</p>
                </div>
                <div className="mt-4 flex items-center justify-between">
                  <StatusPill status={c.tier} />
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" title="Active" />
                </div>
              </div>
            ))}
            {contacts.length === 0 && (
              <div className="w-full p-4 text-center rounded-2xl bg-white dark:bg-[#141B30] border border-slate-200 dark:border-white/10 text-xs text-slate-500">
                No trusted contacts added yet. Add responders in contacts.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Full-Screen SOS Countdown Modal */}
      {countdownActive && (
        <div className="fixed inset-0 z-50 bg-[#0B1020]/95 backdrop-blur-md flex flex-col items-center justify-center p-6 text-center animate-fadeIn">
          <div className="w-32 h-32 rounded-full bg-rose-500/20 text-[#D7263D] flex items-center justify-center text-5xl font-extrabold mb-6 animate-pulse">
            {countdownRemaining}s
          </div>
          <h2 className="text-2xl font-extrabold text-white mb-2">Emergency SOS Triggering</h2>
          <p className="text-slate-300 text-sm max-w-[280px] mb-8">
            Alerting trusted responders in {countdownRemaining} seconds. Tap cancel immediately if accidental.
          </p>
          <button
            onClick={handleCancelSOS} disabled={loading}
            className="w-full max-w-xs py-4 rounded-2xl bg-white text-[#0B1F33] font-extrabold text-base flex items-center justify-center gap-2 shadow-2xl active:scale-95 transition-transform min-h-[48px]"
          >
            <X className="w-5 h-5 text-rose-600" /> Cancel SOS
          </button>
        </div>
      )}

      {/* Settings Bottom Sheet */}
      <BottomSheet isOpen={showSettings} onClose={() => setShowSettings(false)} title="Escalation & Grouping Settings">
        <div className="space-y-4 text-sm">
          <div>
            <label className="text-xs text-slate-500 dark:text-slate-400 block mb-1">Escalation Window (seconds)</label>
            <input
              type="number"
              value={settings?.escalation_window_seconds || 30}
              onChange={(e) => setSettings(s => ({ ...s, escalation_window_seconds: Number(e.target.value) }))}
              className="w-full bg-slate-100 dark:bg-[#0B1020] border border-slate-200 dark:border-white/10 rounded-xl p-3 text-white"
            />
          </div>
          <div>
            <label className="text-xs text-slate-500 dark:text-slate-400 block mb-1">Incident Grouping Radius (meters)</label>
            <input
              type="number"
              value={settings?.incident_radius_m || 150}
              readOnly
              className="w-full bg-slate-100 dark:bg-[#0B1020] border border-slate-200 dark:border-white/10 rounded-xl p-3 text-white"
            />
          </div>
          <button
            onClick={async () => {
              if (!settings) return;
              const { error } = await updateUserSettings(profile.id, {
                escalation_window_seconds: settings.escalation_window_seconds,
              });
              if (error) { setToast(error); return; }
              setShowSettings(false);
              setToast('Settings updated successfully');
            }}
            className="w-full py-3.5 rounded-xl bg-[#2563EB] text-white font-bold text-sm min-h-[48px]"
          >
            Save Settings
          </button>
        </div>
      </BottomSheet>

      <BottomNav role="user" />
    </main>
  );
}
