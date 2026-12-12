'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  ArrowRight,
  Battery,
  CheckCircle2,
  Clock,
  LocateFixed,
  MapPin,
  Radio,
  ShieldAlert,
  SlidersHorizontal,
  Users,
  X,
} from 'lucide-react';
import { AppShell } from '@/components/app-shell';
import { useSafeCircle } from '@/components/safecircle-provider';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Slider } from '@/components/ui/slider';

const COUNTDOWN_DURATION_MS = 5000;

export default function UserHomePage() {
  const router = useRouter();
  const {
    hydrated,
    db,
    currentUser,
    currentSettings,
    batteryPct,
    batteryOverride,
    setBatteryOverride,
    gpsState,
    setLocationMode,
    saveSettings,
    triggerSosNow,
    loginQuickAccount,
  } = useSafeCircle();

  const [countdownTargetMs, setCountdownTargetMs] = useState<number | null>(
    null
  );
  const [secondsLeft, setSecondsLeft] = useState<number>(5);
  const triggeredRef = useRef(false);
  const lastVibratedSecondRef = useRef<number | null>(null);

  const myActiveAlert =
    currentUser?.role === 'user'
      ? db.alerts.find(
          (a) => a.user_id === currentUser.id && a.status === 'active'
        ) ?? null
      : null;

  // Timestamp-based 5-second countdown (never tick-counted)
  useEffect(() => {
    if (countdownTargetMs === null) return;

    triggeredRef.current = false;
    lastVibratedSecondRef.current = null;

    const check = () => {
      const remainingMs = countdownTargetMs - Date.now();
      if (remainingMs <= 0) {
        if (!triggeredRef.current) {
          triggeredRef.current = true;
          setCountdownTargetMs(null);
          const alertId = triggerSosNow();
          if (alertId) {
            router.push('/alert');
          }
        }
        return;
      }
      const ceilSec = Math.ceil(remainingMs / 1000);
      setSecondsLeft(ceilSec);

      if (lastVibratedSecondRef.current !== ceilSec) {
        lastVibratedSecondRef.current = ceilSec;
        if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
          navigator.vibrate(140);
        }
      }
    };

    check();
    const id = window.setInterval(check, 80);
    return () => window.clearInterval(id);
  }, [countdownTargetMs, triggerSosNow, router]);

  const startSosCountdown = () => {
    // Ignore double taps or if already active
    if (myActiveAlert || countdownTargetMs !== null) return;
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate([180, 70, 180]);
    }
    setSecondsLeft(5);
    setCountdownTargetMs(Date.now() + COUNTDOWN_DURATION_MS);
  };

  const cancelCountdown = () => {
    // Cancel creates NOTHING in the database
    setCountdownTargetMs(null);
    triggeredRef.current = false;
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate(0);
    }
  };

  if (!hydrated) {
    return (
      <AppShell>
        <div className="py-12 text-center text-sm font-bold text-[#0B1F33]/70">
          Loading SafeCircle…
        </div>
      </AppShell>
    );
  }

  // Not signed in yet: show quick demo entry
  if (!currentUser) {
    const demoUsers = db.profiles.filter((p) => p.role === 'user');
    const demoResponders = db.profiles.filter((p) => p.role === 'responder');

    return (
      <AppShell>
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Welcome to SafeCircle</CardTitle>
              <CardDescription>
                Choose a demo account for this browser tab, or open full sign in.
                All emergencies are simulated.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="space-y-2">
                <p className="text-xs font-bold uppercase tracking-wider text-[#0B1F33]/65">
                  Users (Send SOS)
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {demoUsers.map((u) => (
                    <Button
                      key={u.id}
                      variant="default"
                      onClick={() => loginQuickAccount(u.id)}
                      className="w-full"
                    >
                      {u.name}
                    </Button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-bold uppercase tracking-wider text-[#0B1F33]/65">
                  Responders (Dashboard)
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {demoResponders.map((r) => (
                    <Button
                      key={r.id}
                      variant="outline"
                      onClick={() => {
                        loginQuickAccount(r.id);
                        router.push('/responder');
                      }}
                      className="w-full"
                    >
                      {r.name}
                    </Button>
                  ))}
                </div>
              </div>

              <Link href="/login" className="block pt-1">
                <Button variant="subtle" className="w-full">
                  Email &amp; password sign in
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              </Link>
            </CardContent>
          </Card>
        </div>
      </AppShell>
    );
  }

  // Signed in as Responder
  if (currentUser.role === 'responder') {
    return (
      <AppShell>
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Radio className="h-5 w-5" aria-hidden="true" />
              <span>Responder Account Active</span>
            </CardTitle>
            <CardDescription>
              You are signed in as <strong>{currentUser.name}</strong>{' '}
              (Responder). Use the Responder Incident Dashboard to monitor and
              respond to circle alerts.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5">
            <Link href="/responder" className="block">
              <Button size="lg" className="w-full">
                Open Responder Dashboard
                <ArrowRight className="h-5 w-5" aria-hidden="true" />
              </Button>
            </Link>
            <Link href="/login" className="block">
              <Button variant="outline" className="w-full">
                Switch to a User Account
              </Button>
            </Link>
          </CardContent>
        </Card>
      </AppShell>
    );
  }

  const myContacts = db.trusted_contacts.filter(
    (tc) => tc.user_id === currentUser.id
  );
  const primaryNames = myContacts
    .filter((tc) => tc.tier === 'primary')
    .map((tc) => db.profiles.find((p) => p.id === tc.contact_id)?.name)
    .filter(Boolean) as string[];
  const secondaryNames = myContacts
    .filter((tc) => tc.tier === 'secondary')
    .map((tc) => db.profiles.find((p) => p.id === tc.contact_id)?.name)
    .filter(Boolean) as string[];

  const locationMode = currentSettings?.location_mode ?? 'simulated';
  const escalationSec = currentSettings?.escalation_window_sec ?? 30;
  const groupingRadius = currentSettings?.grouping_radius_m ?? 150;
  const groupingWindowSec = currentSettings?.grouping_window_sec ?? 300;

  return (
    <AppShell>
      {/* Full-screen 5-second SOS countdown overlay */}
      {countdownTargetMs !== null ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="SOS activation countdown"
          className="fixed inset-0 z-50 flex flex-col items-center justify-between bg-[#0B1F33] px-6 py-10 text-[#FAF9F6]"
        >
          <div className="text-center space-y-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#D7263D] px-3 py-1 text-xs font-bold uppercase tracking-wider text-white">
              <AlertTriangle className="h-4 w-4" aria-hidden="true" />
              <span>Demo mode · Simulated SOS</span>
            </span>
            <h1 className="text-2xl font-bold pt-2">
              Sending SOS to trusted circle
            </h1>
            <p className="text-sm text-[#FAF9F6]/80">
              Primary contacts will be notified when countdown reaches zero.
            </p>
          </div>

          <div className="flex flex-col items-center justify-center my-6">
            <div className="flex h-44 w-44 items-center justify-center rounded-full border-8 border-[#D7263D] bg-[#D7263D]/20">
              <span
                className="text-7xl font-bold tabular-nums text-white"
                aria-live="assertive"
              >
                {secondsLeft}
              </span>
            </div>
            <p className="mt-4 text-sm font-bold text-[#FAF9F6]/85">
              Tap Cancel to abort — nothing will be saved.
            </p>
          </div>

          <button
            type="button"
            onClick={cancelCountdown}
            className="flex min-h-[68px] w-full max-w-xs items-center justify-center gap-2 rounded-2xl bg-white text-xl font-bold text-[#0B1F33] shadow-lg active:scale-[0.98] cursor-pointer"
          >
            <X className="h-6 w-6" aria-hidden="true" />
            <span>Cancel SOS</span>
          </button>
        </div>
      ) : null}

      <div className="space-y-4">
        {/* Active SOS banner if user already has an open alert */}
        {myActiveAlert ? (
          <div className="rounded-2xl border-2 border-[#D7263D] bg-[#D7263D]/10 p-4 space-y-3">
            <div className="flex items-start gap-3">
              <ShieldAlert
                className="h-6 w-6 shrink-0 text-[#D7263D]"
                aria-hidden="true"
              />
              <div>
                <h1 className="text-lg font-bold text-[#B81D31]">
                  SOS Alert Currently Active
                </h1>
                <p className="text-sm text-[#0B1F33]">
                  Only one active alert can run at a time. Open the live screen
                  to track responders, hide location, or mark yourself safe.
                </p>
              </div>
            </div>
            <Link href="/alert" className="block">
              <Button variant="sos" size="lg" className="w-full">
                Open Active Alert
                <ArrowRight className="h-5 w-5" aria-hidden="true" />
              </Button>
            </Link>
          </div>
        ) : null}

        {/* Big Round SOS Button */}
        <section
          aria-label="Emergency SOS trigger"
          className="flex flex-col items-center justify-center rounded-3xl border border-[#0B1F33]/12 bg-white px-4 py-7 text-center shadow-xs"
        >
          <p className="text-xs font-bold uppercase tracking-wider text-[#0B1F33]/65 mb-4">
            Personal Emergency Trigger · Simulated
          </p>

          <button
            type="button"
            disabled={Boolean(myActiveAlert)}
            onClick={startSosCountdown}
            aria-label="Tap for 5-second SOS countdown"
            className="relative flex h-48 w-48 flex-col items-center justify-center rounded-full bg-[#D7263D] text-white shadow-[0_0_0_12px_rgba(215,38,61,0.14)] transition-transform active:scale-95 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#0B1F33]"
          >
            <ShieldAlert className="h-12 w-12 mb-1.5" aria-hidden="true" />
            <span className="text-3xl font-bold tracking-tight leading-none">
              SOS
            </span>
            <span className="mt-1.5 text-xs font-bold uppercase tracking-wide text-white/90">
              {myActiveAlert ? 'Already Active' : 'Tap · 5s Cancel'}
            </span>
          </button>

          <p className="mt-5 max-w-xs text-sm text-[#0B1F33]/80">
            One tap starts a 5-second countdown. Primary contacts are alerted
            first; secondary contacts join automatically if unacknowledged.
          </p>
        </section>

        {/* Trusted Contacts Summary */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Users className="h-5 w-5" aria-hidden="true" />
                <span>Trusted Circle</span>
              </CardTitle>
              <CardDescription>
                {primaryNames.length} primary · {secondaryNames.length}{' '}
                secondary
              </CardDescription>
            </div>
            <Link href="/contacts">
              <Button variant="outline" size="sm">
                Manage
              </Button>
            </Link>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <div className="flex items-center justify-between rounded-xl bg-[#F7F7F4] px-3 py-2">
              <span className="font-bold text-[#0B1F33]">Primary (Immediate)</span>
              <span className="font-bold text-[#0B1F33]">
                {primaryNames.length > 0 ? primaryNames.join(', ') : 'None'}
              </span>
            </div>
            <div className="flex items-center justify-between rounded-xl bg-[#F7F7F4] px-3 py-2">
              <span className="font-bold text-[#0B1F33]">
                Secondary (Escalation)
              </span>
              <span className="font-bold text-[#0B1F33]">
                {secondaryNames.length > 0 ? secondaryNames.join(', ') : 'None'}
              </span>
            </div>
          </CardContent>
        </Card>

        {/* Battery & Location Mode */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <MapPin className="h-5 w-5" aria-hidden="true" />
              <span>Location &amp; Battery</span>
            </CardTitle>
            <CardDescription>
              Choose simulated walking trace or device GPS with automatic
              fallback.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setLocationMode('simulated')}
                className={`flex min-h-[48px] items-center justify-center gap-2 rounded-xl border-2 px-3 text-sm font-bold cursor-pointer ${
                  locationMode === 'simulated'
                    ? 'border-[#0B1F33] bg-[#0B1F33] text-white'
                    : 'border-[#0B1F33]/20 bg-white text-[#0B1F33]'
                }`}
              >
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Simulated</span>
              </button>
              <button
                type="button"
                onClick={() => setLocationMode('real')}
                className={`flex min-h-[48px] items-center justify-center gap-2 rounded-xl border-2 px-3 text-sm font-bold cursor-pointer ${
                  locationMode === 'real'
                    ? 'border-[#0B1F33] bg-[#0B1F33] text-white'
                    : 'border-[#0B1F33]/20 bg-white text-[#0B1F33]'
                }`}
              >
                <LocateFixed className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Real GPS</span>
              </button>
            </div>

            <div className="flex items-center justify-between text-xs text-[#0B1F33]/75">
              <span>
                Origin: {currentUser.startLat.toFixed(4)},{' '}
                {currentUser.startLng.toFixed(4)}
              </span>
              <Badge
                variant={
                  gpsState === 'real_active'
                    ? 'safe'
                    : gpsState === 'real_fallback'
                    ? 'amber'
                    : 'neutral'
                }
              >
                {gpsState === 'real_active'
                  ? 'GPS Live'
                  : gpsState === 'real_fallback'
                  ? 'GPS Fallback (Sim)'
                  : 'Sim Trace'}
              </Badge>
            </div>

            <div className="space-y-2 rounded-xl bg-[#F7F7F4] p-3">
              <div className="flex items-center justify-between text-sm font-bold">
                <span className="flex items-center gap-1.5">
                  <Battery className="h-4 w-4" aria-hidden="true" />
                  <span>Battery Level</span>
                </span>
                <span>
                  {batteryPct}%{' '}
                  {batteryOverride !== null ? '(Override)' : '(Auto)'}
                </span>
              </div>
              <Slider
                aria-label="Battery override percentage"
                min={5}
                max={100}
                value={batteryPct}
                onChange={(e) => setBatteryOverride(Number(e.target.value))}
              />
              {batteryOverride !== null ? (
                <button
                  type="button"
                  onClick={() => setBatteryOverride(null)}
                  className="text-xs font-bold text-[#0B1F33] underline cursor-pointer"
                >
                  Reset to auto drain
                </button>
              ) : null}
            </div>
          </CardContent>
        </Card>

        {/* Configurable Escalation & Grouping Rules */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <SlidersHorizontal className="h-5 w-5" aria-hidden="true" />
              <span>Escalation &amp; Grouping</span>
            </CardTitle>
            <CardDescription>
              Configure auto-escalation timeout (15–300 s) and nearby incident
              grouping.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-sm font-bold">
                <span className="flex items-center gap-1.5">
                  <Clock className="h-4 w-4" aria-hidden="true" />
                  <span>Escalation window</span>
                </span>
                <span>{escalationSec} s</span>
              </div>
              <Slider
                aria-label="Escalation window seconds"
                min={15}
                max={300}
                step={5}
                value={escalationSec}
                onChange={(e) =>
                  saveSettings({ escalation_window_sec: Number(e.target.value) })
                }
              />
              <p className="text-xs text-[#0B1F33]/70">
                Default 30 s. Lower to 15 s for quick secondary escalation tests.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-xl bg-[#F7F7F4] p-2.5 border border-[#0B1F33]/10">
                <div className="font-bold text-[#0B1F33]">Grouping Radius</div>
                <div className="mt-1 flex items-center justify-between">
                  <span>{groupingRadius} m</span>
                  <div className="flex gap-1">
                    {[150, 300].map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => saveSettings({ grouping_radius_m: r })}
                        className={`rounded px-1.5 py-0.5 font-bold cursor-pointer ${
                          groupingRadius === r
                            ? 'bg-[#0B1F33] text-white'
                            : 'bg-white border border-[#0B1F33]/20'
                        }`}
                      >
                        {r}m
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              <div className="rounded-xl bg-[#F7F7F4] p-2.5 border border-[#0B1F33]/10">
                <div className="font-bold text-[#0B1F33]">Grouping Window</div>
                <div className="mt-1 flex items-center justify-between">
                  <span>{Math.round(groupingWindowSec / 60)} min</span>
                  <div className="flex gap-1">
                    {[300, 600].map((w) => (
                      <button
                        key={w}
                        type="button"
                        onClick={() => saveSettings({ grouping_window_sec: w })}
                        className={`rounded px-1.5 py-0.5 font-bold cursor-pointer ${
                          groupingWindowSec === w
                            ? 'bg-[#0B1F33] text-white'
                            : 'bg-white border border-[#0B1F33]/20'
                        }`}
                      >
                        {w / 60}m
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
