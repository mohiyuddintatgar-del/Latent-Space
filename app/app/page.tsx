// User Home Page (/app)
'use client';

import React, { useEffect, useState } from 'react';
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
import { HoldToConfirm } from '@/components/hold-to-confirm';
import { BatteryChip } from '@/components/battery-chip';
import { SimulationBadge } from '@/components/simulation-badge';
import { ConnectionChip } from '@/components/connection-chip';
import { StatusPill } from '@/components/status-pill';
import { BottomSheet } from '@/components/bottom-sheet';
import { Toast } from '@/components/toast';
import { Shield, Users, Settings, LogOut, Plus, MapPin, Battery, Smartphone } from 'lucide-react';
import type { Profile, TrustedContact, Settings as SettingsType } from '@/lib/types';

export default function UserHomePage() {
  const router = useRouter();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [contacts, setContacts] = useState<any[]>([]);
  const [settings, setSettings] = useState<Pick<SettingsType, 'escalation_window_seconds' | 'incident_radius_m'>>({ escalation_window_seconds: 30, incident_radius_m: 150 });
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [simLat, setSimLat] = useState(15.3647);
  const [simLng, setSimLng] = useState(75.1240);
  const [battery, setBattery] = useState(95);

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

      // Check active alert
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
  }, [router]);

  const handleTriggerSOS = async () => {
    if (!profile) return;
    setLoading(true);
    const { data, error } = await createAlert(simLat, simLng, battery);
    setLoading(false);

    if (error || !data) {
      setToast(error || 'Failed to trigger SOS');
      return;
    }

    router.push('/alert');
  };

  const handleSignOut = async () => {
    await signOutPersona();
    router.push('/login');
  };

  if (loading || !profile) {
    return (
      <div className="min-h-screen bg-[#0B1020] text-white flex items-center justify-center">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-rose-500" />
      </div>
    );
  }

  return (
    <main className="min-h-screen bg-[#0B1020] text-slate-100 p-6 max-w-md mx-auto flex flex-col justify-between">
      {toast && <Toast message={toast} type="error" onClose={() => setToast(null)} />}

      <div>
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-rose-500/20 text-rose-400 font-bold flex items-center justify-center">
              {profile.name[0]}
            </div>
            <div>
              <h2 className="font-extrabold text-white text-base">Hello, {profile.name}</h2>
              <p className="text-xs text-slate-400">Personal SOS Coordinator</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <BatteryChip pct={battery} />
            <SimulationBadge />
          </div>
        </div>

        <div className="flex items-center justify-between mb-4">
          <ConnectionChip />
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowSettings(true)}
              className="p-2 rounded-xl bg-[#141B30] border border-white/10 text-slate-300 hover:text-white"
            >
              <Settings className="w-4 h-4" />
            </button>
            <button
              onClick={handleSignOut}
              className="p-2 rounded-xl bg-[#141B30] border border-white/10 text-slate-300 hover:text-white"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Huge Central SOS Button */}
        <HoldToConfirm onTrigger={handleTriggerSOS} />

        {/* Trusted Circle Section */}
        <div className="mt-8">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold text-slate-300 flex items-center gap-2">
              <Users className="w-4 h-4 text-blue-400" /> Your Trusted Circle
            </h3>
            <button
              onClick={() => router.push('/contacts')}
              className="text-xs text-blue-400 hover:underline flex items-center gap-1 font-semibold"
            >
              <Plus className="w-3.5 h-3.5" /> Manage
            </button>
          </div>

          <div className="flex gap-3 overflow-x-auto pb-2 scrollbar-none">
            {contacts.map((c) => (
              <div
                key={c.id}
                className="min-w-[140px] p-3.5 rounded-2xl bg-[#141B30] border border-white/10 flex flex-col justify-between"
              >
                <div>
                  <h4 className="font-bold text-white text-sm">{c.responder?.name || 'Responder'}</h4>
                  <p className="text-[11px] text-slate-400 capitalize">{c.responder?.role}</p>
                </div>
                <div className="mt-3 flex items-center justify-between">
                  <StatusPill status={c.tier} />
                  <span className="w-2 h-2 rounded-full bg-emerald-400" title="Active" />
                </div>
              </div>
            ))}
            {contacts.length === 0 && (
              <div className="w-full p-4 text-center rounded-2xl bg-[#141B30] border border-white/10 text-xs text-slate-400">
                No trusted contacts yet. Add responders in contacts.
              </div>
            )}
          </div>
        </div>

        {/* Simulation Panel */}
        <div className="mt-6 p-4 rounded-2xl bg-[#141B30] border border-white/10">
          <h4 className="text-xs font-bold uppercase tracking-wider text-amber-400 mb-3 flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5" /> Simulation Controls
          </h4>
          <div className="space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-slate-300">Simulated Battery</span>
              <input
                type="range"
                min="5"
                max="100"
                value={battery}
                onChange={(e) => setBattery(Number(e.target.value))}
                className="w-36 accent-rose-500"
              />
              <span className="font-mono text-slate-200">{battery}%</span>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-8 pt-4 border-t border-white/10 flex items-center justify-between text-xs text-slate-500">
        <span>SafeCircle v1.0</span>
        <button onClick={() => router.push('/history')} className="text-blue-400 hover:underline">
          View Event Audit Log →
        </button>
      </div>

      {/* Settings Bottom Sheet */}
      <BottomSheet isOpen={showSettings} onClose={() => setShowSettings(false)} title="Escalation & Grouping Settings">
        <div className="space-y-4 text-sm">
          <div>
            <label className="text-xs text-slate-400 block mb-1">Escalation Window (seconds)</label>
            <input
              type="number"
              value={settings?.escalation_window_seconds || 30}
              onChange={(e) => setSettings(s => ({ ...s, escalation_window_seconds: Number(e.target.value) }))}
              className="w-full bg-[#0B1020] border border-white/10 rounded-xl p-3 text-white"
            />
          </div>
          <div>
            <label className="text-xs text-slate-400 block mb-1">Incident Grouping Radius (meters)</label>
            <input
              type="number"
              value={settings?.incident_radius_m || 150}
              readOnly
              className="w-full bg-[#0B1020] border border-white/10 rounded-xl p-3 text-white"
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
            className="w-full py-3 rounded-xl bg-blue-600 text-white font-bold text-sm"
          >
            Save Settings
          </button>
        </div>
      </BottomSheet>
    </main>
  );
}
