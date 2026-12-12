// Responder Console Page (/responder)
'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  getCurrentProfile,
  getResponderNotifications,
  setResponderStatus,
  advanceResponderPosition,
  getIncidentView,
  signOutPersona,
} from '@/lib/api';
import dynamic from 'next/dynamic';
const LiveMap = dynamic(() => import('@/components/live-map').then(m => m.LiveMap), { ssr: false });
import { ResponderStepper } from '@/components/responder-stepper';
import { SimulationBadge } from '@/components/simulation-badge';
import { Toast } from '@/components/toast';
import { EmptyState } from '@/components/empty-state';
import { Shield, Bell, Navigation, CheckCircle2, LogOut } from 'lucide-react';
import type { Profile, IncidentView } from '@/lib/types';

export default function ResponderPage() {
  const router = useRouter();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [selectedIncidentId, setSelectedIncidentId] = useState<string | null>(null);
  const [incidentView, setIncidentView] = useState<IncidentView | null>(null);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    async function init() {
      const user = await getCurrentProfile();
      if (!user) {
        router.push('/login');
        return;
      }
      if (user.role !== 'responder') {
        router.push('/app');
        return;
      }
      setProfile(user);

      const { data: notifs } = await getResponderNotifications(user.id);
      if (notifs && notifs.length > 0) {
        setNotifications(notifs);
        setSelectedIncidentId(notifs[0].incident_id);
        const { data: view } = await getIncidentView(notifs[0].incident_id);
        if (view) setIncidentView(view);
      }
      setLoading(false);
    }
    init();
  }, [router]);

  const handleUpdateStatus = async (alertId: string, status: 'acknowledged' | 'en_route' | 'resolved') => {
    const { data, error } = await setResponderStatus(alertId, status);
    if (error) {
      setToast(error);
      return;
    }
    setToast(`Status updated to ${status}`);
    if (selectedIncidentId) {
      const { data: view } = await getIncidentView(selectedIncidentId);
      if (view) setIncidentView(view);
    }
  };

  const handleSignOut = async () => {
    await signOutPersona();
    router.push('/login');
  };

  if (loading || !profile) {
    return (
      <div className="min-h-screen bg-[#0B1020] text-white flex items-center justify-center">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-indigo-500" />
      </div>
    );
  }

  const activeNotif = notifications.find(n => n.incident_id === selectedIncidentId);

  return (
    <main className="min-h-screen bg-[#0B1020] text-slate-100 p-6 max-w-md mx-auto flex flex-col justify-between">
      {toast && <Toast message={toast} type="info" onClose={() => setToast(null)} />}

      <div>
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-indigo-500/20 text-indigo-400 font-bold flex items-center justify-center">
              {profile.name[0]}
            </div>
            <div>
              <h2 className="font-extrabold text-white text-base">Responder: {profile.name}</h2>
              <p className="text-xs text-slate-400">Trusted Responder Console</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <SimulationBadge />
            <button onClick={handleSignOut} className="p-2 rounded-xl bg-[#141B30] border border-white/10 text-slate-300">
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>

        {notifications.length === 0 ? (
          <EmptyState title="All Clear" description="No active emergency alerts requiring your response." />
        ) : (
          <div className="space-y-4">
            {/* Incident selector */}
            <div className="flex gap-2 overflow-x-auto pb-2">
              {notifications.map((n) => (
                <button
                  key={n.id}
                  onClick={() => {
                    setSelectedIncidentId(n.incident_id);
                    getIncidentView(n.incident_id).then(res => res.data && setIncidentView(res.data));
                  }}
                  className={`px-4 py-2 rounded-xl text-xs font-bold border whitespace-nowrap transition-all ${
                    selectedIncidentId === n.incident_id
                      ? 'bg-indigo-600 text-white border-indigo-500 shadow-[0_0_15px_rgba(99,102,241,0.4)]'
                      : 'bg-[#141B30] text-slate-400 border-white/10'
                  }`}
                >
                  Alert from {n.alerts?.profiles?.name || 'User'} ({n.new_person_count} new)
                </button>
              ))}
            </div>

            {/* Live Map */}
            {activeNotif && (
              <div className="h-64 mb-4">
                <LiveMap
                  userLat={15.3647}
                  userLng={75.1240}
                  responders={incidentView?.responders.map(r => ({ name: r.responder_name, status: r.status })) ?? []}
                  sharing={activeNotif.alerts?.sharing}
                />
              </div>
            )}

            {/* Victim Info Card */}
            {activeNotif?.alerts && (
              <div className="p-4 rounded-2xl bg-[#141B30] border border-white/10 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-bold text-white text-base">{activeNotif.alerts.profiles?.name}</h3>
                    <p className="text-xs text-slate-400">Triggered at {new Date(activeNotif.alerts.triggered_at).toLocaleTimeString()}</p>
                  </div>
                  <span className="text-xs font-mono font-bold text-rose-400 bg-rose-500/10 px-2.5 py-1 rounded-full border border-rose-500/20">
                    Battery: {activeNotif.alerts.profiles?.battery_pct || 90}%
                  </span>
                </div>

                {/* State Machine Action Buttons */}
                <div className="pt-2 border-t border-white/10 space-y-2">
                  <button
                    onClick={() => handleUpdateStatus(activeNotif.alert_id, 'acknowledged')}
                    className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm shadow-lg flex items-center justify-center gap-2"
                  >
                    Acknowledge Alert
                  </button>
                  <button
                    onClick={() => handleUpdateStatus(activeNotif.alert_id, 'en_route')}
                    className="w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-sm shadow-lg flex items-center justify-center gap-2"
                  >
                    <Navigation className="w-4 h-4" /> I'm On My Way (En Route)
                  </button>
                  <button
                    onClick={() => handleUpdateStatus(activeNotif.alert_id, 'resolved')}
                    className="w-full py-3 rounded-xl bg-slate-700 hover:bg-slate-600 text-white font-bold text-sm"
                  >
                    Mark Resolved
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      <div className="mt-8 pt-4 border-t border-white/10 text-center text-xs text-slate-500">
        SafeCircle Responder Console · All emergencies are simulated.
      </div>
    </main>
  );
}
