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
import { StatusPill } from '@/components/status-pill';
import { SlideToConfirm } from '@/components/slide-to-confirm';
import { BottomNav } from '@/components/bottom-nav';
import { Toast } from '@/components/toast';
import { Shield, AlertTriangle, Lock, CheckCircle2, Clock, Navigation, WifiOff } from 'lucide-react';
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
  const [lastUpdatedSecAgo, setLastUpdatedSecAgo] = useState(0);

  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const telemetryRef = useRef<NodeJS.Timeout | null>(null);
  const sharingRef = useRef(false);
  const lastUpdateTimestampRef = useRef<number>(Date.now());

  useEffect(() => {
    if (resolvedSuccess) return;
    let cancelled = false;
    async function init() {
      const user = await getCurrentProfile();
      if (!user) {
        router.push('/login');
        return;
      }
      setProfile(user);

      const { data: activeAlert } = await getActiveAlertForUser(user.id);
      if (cancelled) return;
      if (!activeAlert) {
        router.push('/app');
        return;
      }
      setAlert(activeAlert);
      sharingRef.current = activeAlert.sharing;
      setSharing(activeAlert.sharing);

      const { data: view } = await getIncidentView(activeAlert.incident_id);
      if (cancelled) return;
      if (view) setIncidentView(view);

      // Elapsed timer
      const startTime = new Date(activeAlert.triggered_at).getTime();
      timerRef.current = setInterval(() => {
        setElapsed(Math.floor((Date.now() - startTime) / 1000));
        setLastUpdatedSecAgo(Math.floor((Date.now() - lastUpdateTimestampRef.current) / 1000));
      }, 1000);

      // The database scheduler owns escalation. Only upload simulated updates
      // for a simulation started in this tab. Never overwrite a GPS fix.
      const simulate = sessionStorage.getItem('location-mode-' + activeAlert.id) === 'simulated';
      let refreshing = false;
      telemetryRef.current = setInterval(async () => {
        if (cancelled || refreshing) return;
        refreshing = true;
        try {
          const { data: current } = await getActiveAlertForUser(user.id);
          if (cancelled || !current || current.id !== activeAlert.id) return;
          setAlert(current);
          if (!current.sharing) {
            sharingRef.current = false;
            setSharing(false);
          }
          if (simulate && sharingRef.current) {
            const { error } = await insertLocationUpdate(current.id,
              15.3647 + (Math.random() - 0.5) * 0.001,
              75.1240 + (Math.random() - 0.5) * 0.001, user.battery_pct ?? 90);
            if (!error) lastUpdateTimestampRef.current = Date.now();
          }
          const { data } = await getIncidentView(current.incident_id);
          if (!cancelled) setIncidentView(data);
        } finally {
          refreshing = false;
        }
      }, 3000);
    }
    init();

    return () => {
      cancelled = true;
      if (timerRef.current) clearInterval(timerRef.current);
      if (telemetryRef.current) clearInterval(telemetryRef.current);
    };
  }, [router, resolvedSuccess]);

  const handleStopSharing = async () => {
    if (!alert) return;
    const { error } = await stopSharing(alert.id);
    if (error) {
      setToast(error);
      return;
    }
    sharingRef.current = false;
    setSharing(false);
    setToast('Location sharing stopped. Coordinates hidden from responders.');
  };

  const handleResolve = async () => {
    if (!alert) return;
    const { error } = await resolveAlert(alert.id);
    if (error) {
      setToast(error);
      return;
    }
    sessionStorage.removeItem('location-mode-' + alert.id);
    setResolvedSuccess(true);
  };

  if (resolvedSuccess) {
    return (
      <div className="min-h-screen bg-[#0B1020] text-white flex flex-col items-center justify-center p-6 text-center max-w-md mx-auto">
        <div className="w-20 h-20 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center mb-6 shadow-[0_0_30px_rgba(45,212,167,0.4)]">
          <CheckCircle2 className="w-10 h-10" />
        </div>
        <h1 className="text-2xl font-extrabold mb-2">You are safe</h1>
        <p className="text-slate-300 text-sm mb-8">
          Emergency alert successfully resolved. Incident closed and location sharing terminated.
        </p>
        <button
          onClick={() => router.push('/app')}
          className="w-full py-4 rounded-2xl bg-[#2563EB] text-white font-bold text-base shadow-lg min-h-[48px]"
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
    <main className="min-h-screen bg-[#F7F7F4] dark:bg-[#0B1020] text-[#0B1F33] dark:text-slate-100 p-6 max-w-md mx-auto flex flex-col justify-between">
      {toast && <Toast message={toast} type="info" onClose={() => setToast(null)} />}

      <div>
        {/* Header */}
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <span className="w-3 h-3 rounded-full bg-[#D7263D] animate-ping" />
            <h1 className="font-extrabold text-base">Alert Active · {formatTime(elapsed)}</h1>
          </div>
          <div className="flex items-center gap-2">
            <BatteryChip pct={profile?.battery_pct || 90} />
            <SimulationBadge />
          </div>
        </div>

        {/* Stale Signal Warning */}
        {sharing && lastUpdatedSecAgo > 15 && (
          <div className="mb-4 p-3 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-700 dark:text-amber-300 text-xs flex items-center gap-2 font-semibold animate-pulse">
            <WifiOff className="w-4 h-4" /> Stale signal: last telemetry update {lastUpdatedSecAgo}s ago
          </div>
        )}

        {/* Live Map */}
        <div className="h-64 mb-4">
          <LiveMap
            userLat={incidentView?.representative_lat}
            userLng={incidentView?.representative_lng}
            sharing={sharing}
          />
        </div>

        {/* Escalation & Status Card */}
        <div className="p-4 rounded-2xl bg-white dark:bg-[#141B30] border border-slate-200 dark:border-white/10 mb-4 shadow-sm">
          <h3 className="text-xs font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400 mb-2 flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5" /> Escalation Status
          </h3>
          <p className="text-sm font-medium">
            {alert?.escalated_at ? 'Escalated to secondary contacts' : 'Waiting for primary responders to acknowledge'}
          </p>
        </div>

        {/* Responders List */}
        <div className="space-y-2 mb-6">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">Responders</h3>
          {incidentView?.responders?.map((r: any) => (
            <div key={r.responder_id} className="p-3.5 rounded-2xl bg-white dark:bg-[#141B30] border border-slate-200 dark:border-white/10 flex items-center justify-between shadow-sm">
              <div>
                <h4 className="font-bold text-sm">{r.responder_name}</h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 capitalize">{r.status.replace('_', ' ')}</p>
              </div>
              <div className="text-right">
                <span className="text-xs font-mono font-bold text-blue-600 dark:text-blue-400">
                  {r.distance_m ? `${Math.round(r.distance_m)}m` : '—'}
                </span>
                <span className="block text-[10px] text-slate-500 dark:text-slate-400 font-mono">
                  ETA (estimated): {r.eta_seconds ? `${r.eta_seconds}s` : '—'}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Bottom Actions */}
      <div className="space-y-3 pt-4 border-t border-slate-200 dark:border-white/10">
        {sharing ? (
          <button
            onClick={handleStopSharing}
            className="w-full py-3.5 rounded-2xl bg-rose-500/10 hover:bg-rose-500/20 text-[#D7263D] border border-rose-500/30 font-bold text-sm flex items-center justify-center gap-2 min-h-[48px]"
          >
            <Lock className="w-4 h-4" /> Stop Sharing Location
          </button>
        ) : (
          <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-800 dark:text-amber-300 text-xs text-center font-semibold">
            🔒 Location hidden from responders
          </div>
        )}

        <SlideToConfirm onConfirm={handleResolve} label="Slide to Resolve (I'm Safe)" color="bg-emerald-600" />
      </div>

      <BottomNav role="user" />
    </main>
  );
}
