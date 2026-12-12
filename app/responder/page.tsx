// Responder Console Page (/responder)
'use client';

import React, { useEffect, useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import {
  getCurrentProfile,
  getResponderNotifications,
  setResponderStatus,
  advanceResponderPosition,
  getResponderStatus,
  getIncidentView,
  signOutPersona,
} from '@/lib/api';
import dynamic from 'next/dynamic';
const LiveMap = dynamic(() => import('@/components/live-map').then(m => m.LiveMap), { ssr: false });
import { SimulationBadge } from '@/components/simulation-badge';
import { BottomNav } from '@/components/bottom-nav';
import { Toast } from '@/components/toast';
import { EmptyState } from '@/components/empty-state';
import { Shield, Bell, Navigation, CheckCircle2, LogOut, Clock, MapPin } from 'lucide-react';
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

    }
    init();
  }, [router]);

  useEffect(() => {
    if (!profile) return;
    const responderId = profile.id;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;
    async function refresh() {
      const { data, error } = await getResponderNotifications(responderId);
      if (cancelled) return;
      if (error) setToast(error);
      const inbox = data ?? [];
      setNotifications(inbox);
      const selected = inbox.find(n => n.incident_id === selectedIncidentId) ?? inbox[0];
      if (!selected) {
        setIncidentView(null);
        setLoading(false);
      } else if (selected.incident_id !== selectedIncidentId) {
        setSelectedIncidentId(selected.incident_id);
        return;
      } else {
        const { data: view } = await getIncidentView(selected.incident_id);
        if (cancelled) return;
        setIncidentView(view);
        setLoading(false);
        for (const a of view?.alerts ?? []) {
          if (!a.sharing || a.status !== 'active') continue;
          const status = await getResponderStatus(a.alert_id, responderId);
          if (!cancelled && status.data?.status === 'en_route') await advanceResponderPosition(a.alert_id);
        }
      }
      if (!cancelled) timer = setTimeout(refresh, 3000);
    }
    refresh();
    return () => { cancelled = true; clearTimeout(timer); };
  }, [profile, selectedIncidentId]);

  const handleUpdateStatus = async (alertId: string, status: 'acknowledged' | 'en_route' | 'resolved') => {
    const { error } = await setResponderStatus(alertId, status);
    if (error) {
      setToast(error);
      return;
    }
    setToast(`Status updated to ${status}`);
    if (status === 'en_route') {
      await advanceResponderPosition(alertId);
    }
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
      <div className="min-h-screen bg-[#F7F7F4] dark:bg-[#0B1020] text-white flex items-center justify-center">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-indigo-500" />
      </div>
    );
  }

  const current = incidentView?.incident_id === selectedIncidentId ? incidentView : null;
  const activeAlerts = current?.alerts.filter(a => a.status === 'active') ?? [];

  return (
    <main className="min-h-screen bg-[#F7F7F4] dark:bg-[#0B1020] text-[#0B1F33] dark:text-slate-100 p-6 max-w-md mx-auto flex flex-col justify-between">
      {toast && <Toast message={toast} type="info" onClose={() => setToast(null)} />}

      <div>
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-indigo-500/10 dark:bg-indigo-500/20 text-indigo-600 dark:text-indigo-400 font-bold flex items-center justify-center text-lg">
              {profile.name[0]}
            </div>
            <div>
              <h2 className="font-extrabold text-base">Responder: {profile.name}</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">Trusted Responder Console</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <SimulationBadge />
            <button
              onClick={handleSignOut}
              aria-label="Sign out"
              className="p-3 rounded-xl bg-white dark:bg-[#141B30] border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-300 min-w-[48px] min-h-[48px] flex items-center justify-center shadow-sm"
            >
              <LogOut className="w-5 h-5" />
            </button>
          </div>
        </div>

        {notifications.length === 0 ? (
          <EmptyState title="All Clear" description="No active emergency alerts requiring your response." />
        ) : (
          <div className="space-y-4">
            {/* Incident selector with badges */}
            <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-none">
              {notifications.map((n) => (
                <button
                  key={n.id}
                  onClick={() => {
                    setSelectedIncidentId(n.incident_id);
                    setIncidentView(null);
                  }}
                  className={`px-4 py-2.5 rounded-xl text-xs font-bold border whitespace-nowrap transition-all min-h-[44px] flex items-center gap-2 ${
                    selectedIncidentId === n.incident_id
                      ? 'bg-indigo-600 text-white border-indigo-500 shadow-md'
                      : 'bg-white dark:bg-[#141B30] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-white/10'
                  }`}
                >
                  <span>Incident {n.incident_id.slice(0, 6)}</span>
                  {n.new_person_count > 1 && (
                    <span className="px-1.5 py-0.5 bg-rose-500 text-white rounded-full text-[10px] font-extrabold">
                      +{n.new_person_count - 1} new
                    </span>
                  )}
                </button>
              ))}
            </div>

            {/* Live Map */}
            {current && (
              <div className="h-64 mb-4">
                <LiveMap
                  userLat={current.representative_lat}
                  userLng={current.representative_lng}
                  sharing={activeAlerts.some(a => a.sharing)}
                />
              </div>
            )}

            {/* Incident Action Card */}
            {activeAlerts.map((activeNotif, index) => (
              <div key={activeNotif.alert_id} className="p-4 rounded-2xl bg-white dark:bg-[#141B30] border border-slate-200 dark:border-white/10 space-y-3 shadow-sm">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-bold text-base">Alert {index + 1}</h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Triggered at {new Date(activeNotif.triggered_at).toLocaleTimeString()}
                    </p>
                  </div>
                  <span className="text-xs font-mono font-bold text-rose-600 dark:text-rose-400 bg-rose-500/10 px-3 py-1 rounded-full border border-rose-500/20">
                    Battery: {activeNotif.latest_battery == null ? "Hidden" : activeNotif.latest_battery + "%"}
                  </span>
                </div>

                {/* State Machine Action Buttons */}
                <div className="pt-3 border-t border-slate-200 dark:border-white/10 space-y-2.5">
                  <button
                    onClick={() => handleUpdateStatus(activeNotif.alert_id, 'acknowledged')}
                    className="w-full py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm shadow-md flex items-center justify-center gap-2 min-h-[48px]"
                  >
                    <CheckCircle2 className="w-4 h-4" /> Acknowledge Alert
                  </button>
                  <button
                    onClick={() => handleUpdateStatus(activeNotif.alert_id, 'en_route')}
                    className="w-full py-3.5 rounded-xl bg-[#2563EB] hover:bg-blue-600 text-white font-bold text-sm shadow-md flex items-center justify-center gap-2 min-h-[48px]"
                  >
                    <Navigation className="w-4 h-4" /> I'm On My Way (En Route)
                  </button>
                  <button
                    onClick={() => handleUpdateStatus(activeNotif.alert_id, 'resolved')}
                    className="w-full py-3.5 rounded-xl bg-slate-700 hover:bg-slate-600 text-white font-bold text-sm min-h-[48px]"
                  >
                    Mark Resolved
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="mt-8 text-center text-xs text-slate-500">
        SafeCircle Responder Console · All emergencies are simulated.
      </div>

      <BottomNav role="responder" />
    </main>
  );
}
