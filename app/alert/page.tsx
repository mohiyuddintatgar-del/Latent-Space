// Active Alert Screen (/alert)
'use client';

import React, { useEffect, useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import {
  getCurrentProfile,
  getActiveAlertForUser,
  insertLocationUpdate,
  stopSharing,
  resolveAlert,
  getIncidentView,
} from '@/lib/api';
import dynamic from 'next/dynamic';
const LiveMap = dynamic(() => import('@/components/live-map').then(m => m.LiveMap), { ssr: false });
import { BatteryChip } from '@/components/battery-chip';
import { SimulationBadge } from '@/components/simulation-badge';
import { CountdownRing } from '@/components/countdown-ring';
import { StatusPill } from '@/components/status-pill';
import { SlideToConfirm } from '@/components/slide-to-confirm';
import { Toast } from '@/components/toast';
import { Shield, AlertTriangle, Lock, CheckCircle2, Navigation, Clock } from 'lucide-react';
import type { Profile, Alert, IncidentView } from '@/lib/types';

export default function ActiveAlertPage() {
  const router = useRouter();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [alert, setAlert] = useState<Alert | null>(null);
  const [incidentView, setIncidentView] = useState<IncidentView | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [sharing, setSharing] = useState(true);
  const [toast, setToast] = useState<string | null>(null);
  const [resolvedSuccess, setResolvedSuccess] = useState(false);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const telemetryRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    async function init() {
      const user = await getCurrentProfile();
      if (!user) {
        router.push('/login');
        return;
      }
      setProfile(user);

      const { data: activeAlert } = await getActiveAlertForUser(user.id);
      if (!activeAlert) {
        router.push('/app');
        return;
      }
      setAlert(activeAlert);
      setSharing(activeAlert.sharing);

      // Get incident view
      const { data: view } = await getIncidentView(activeAlert.incident_id);
      if (view) setIncidentView(view);

      // Start elapsed timer
      const startTime = new Date(activeAlert.triggered_at).getTime();
      timerRef.current = setInterval(() => {
        setElapsed(Math.floor((Date.now() - startTime) / 1000));
      }, 1000);

      // Start telemetry interval (every 3s)
      telemetryRef.current = setInterval(async () => {
        if (!activeAlert.sharing) return;
        await insertLocationUpdate(activeAlert.id, 15.3647 + (Math.random() - 0.5) * 0.001, 75.1240 + (Math.random() - 0.5) * 0.001, user.battery_pct || 90);
        const { data: updatedView } = await getIncidentView(activeAlert.incident_id);
        if (updatedView) setIncidentView(updatedView);
      }, 3000);
    }
    init();

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (telemetryRef.current) clearInterval(telemetryRef.current);
    };
  }, [router]);

  const handleStopSharing = async () => {
    if (!alert) return;
    const { data, error } = await stopSharing(alert.id);
    if (error) {
      setToast(error);
      return;
    }
    setSharing(false);
    setToast('Location sharing stopped. Responders can no longer see coordinates.');
  };

  const handleResolve = async () => {
    if (!alert) return;
    const { data, error } = await resolveAlert(alert.id);
    if (error) {
      setToast(error);
      return;
    }
    setResolvedSuccess(true);
  };

  if (resolvedSuccess) {
    return (
      <div className="min-h-screen bg-[#0B1020] text-white flex flex-col items-center justify-center p-6 text-center max-w-md mx-auto">
        <div className="w-20 h-20 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center mb-6 shadow-[0_0_30px_rgba(45,212,167,0.4)]">
          <CheckCircle2 className="w-10 h-10" />
        </div>
        <h1 className="text-2xl font-extrabold mb-2">You are safe</h1>
        <p className="text-slate-400 text-sm mb-8">
          Emergency alert successfully resolved. Incident closed and location sharing terminated.
        </p>
        <button
          onClick={() => router.push('/app')}
          className="w-full py-4 rounded-2xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-base shadow-lg"
        >
          Return to Home
        </button>
      </div>
    );
  }

  const formatTime = (secs: number) => {
    const mins = Math.floor(secs / 60);
    const s = secs % 60;
    return `${mins.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  return (
    <main className="min-h-screen bg-[#0B1020] text-slate-100 p-6 max-w-md mx-auto flex flex-col justify-between">
      {toast && <Toast message={toast} type="info" onClose={() => setToast(null)} />}

      <div>
        {/* Header */}
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <span className="w-3 h-3 rounded-full bg-rose-500 animate-ping" />
            <h1 className="font-extrabold text-white text-base">Alert Active · {formatTime(elapsed)}</h1>
          </div>
          <div className="flex items-center gap-2">
            <BatteryChip pct={profile?.battery_pct || 90} />
            <SimulationBadge />
          </div>
        </div>

        {/* Live Map */}
        <div className="h-64 mb-4">
          <LiveMap
            userLat={15.3647}
            userLng={75.1240}
            responders={incidentView?.responders.map(r => ({ name: r.responder_name, status: r.status })) ?? []}
            sharing={sharing}
          />
        </div>

        {/* Escalation & Status Card */}
        <div className="p-4 rounded-2xl bg-[#141B30] border border-white/10 mb-4">
          <h3 className="text-xs font-bold uppercase tracking-wider text-amber-400 mb-2 flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5" /> Escalation Status
          </h3>
          <p className="text-sm text-slate-300">
            {alert?.escalated_at ? 'Escalated to secondary contacts' : 'Waiting for primary responders to acknowledge'}
          </p>
        </div>

        {/* Responders List */}
        <div className="space-y-2 mb-6">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">Responders</h3>
          {incidentView?.responders?.map((r: any) => (
            <div key={r.responder_id} className="p-3 rounded-xl bg-[#141B30] border border-white/10 flex items-center justify-between">
              <div>
                <h4 className="font-bold text-white text-sm">{r.responder_name}</h4>
                <p className="text-xs text-slate-400 capitalize">{r.status.replace('_', ' ')}</p>
              </div>
              <div className="text-right">
                <span className="text-xs font-mono font-bold text-blue-400">{r.distance_m ? `${Math.round(r.distance_m)}m` : '—'}</span>
                <span className="block text-[10px] text-slate-400">ETA: {r.eta_seconds ? `${r.eta_seconds}s` : '—'}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Bottom Actions */}
      <div className="space-y-3 pt-4 border-t border-white/10">
        {sharing ? (
          <button
            onClick={handleStopSharing}
            className="w-full py-3 rounded-2xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/30 font-bold text-sm flex items-center justify-center gap-2"
          >
            <Lock className="w-4 h-4" /> Stop Sharing Location
          </button>
        ) : (
          <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-300 text-xs text-center font-semibold">
            🔒 Location hidden from responders
          </div>
        )}

        <SlideToConfirm onConfirm={handleResolve} label="Slide to Resolve (I'm Safe)" color="bg-emerald-600" />
      </div>
    </main>
  );
}
