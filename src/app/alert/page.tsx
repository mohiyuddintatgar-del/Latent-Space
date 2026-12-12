'use client';

import Link from 'next/link';
import {
  AlertTriangle,
  Battery,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  MapPin,
  Navigation,
  ShieldCheck,
  WifiOff,
} from 'lucide-react';
import { AppShell } from '@/components/app-shell';
import {
  LiveMap,
  MapMarkerPoint,
  MapTrail,
} from '@/components/map/live-map';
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
import {
  AlertStatusBadge,
  EscalatedBadge,
  ResponderStatusBadge,
} from '@/components/ui/status-pill';
import {
  BASE_CENTER,
  formatDistance,
  formatEstimatedEta,
  formatTimeAgo,
  haversineMeters,
} from '@/lib/geo';

export default function ActiveAlertPage() {
  const {
    hydrated,
    db,
    currentUser,
    nowMs,
    batteryPct,
    batteryOverride,
    setBatteryOverride,
    telemetryPausedForTest,
    setTelemetryPausedForTest,
    stopSharing,
    resumeSharing,
    resolveMyAlert,
  } = useSafeCircle();

  if (!hydrated) {
    return (
      <AppShell>
        <div className="py-12 text-center text-sm font-bold text-[#0B1F33]/70">
          Loading active alert…
        </div>
      </AppShell>
    );
  }

  if (!currentUser || currentUser.role !== 'user') {
    return (
      <AppShell>
        <Card>
          <CardHeader>
            <CardTitle>Active SOS Screen</CardTitle>
            <CardDescription>
              Sign in as a User (Asha, Ravi, or Neha) to view or manage an
              active SOS alert.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Link href="/login">
              <Button className="w-full">Go to Sign In</Button>
            </Link>
          </CardContent>
        </Card>
      </AppShell>
    );
  }

  const activeAlert =
    db.alerts.find(
      (a) => a.user_id === currentUser.id && a.status === 'active'
    ) ?? null;

  const latestResolvedAlert = !activeAlert
    ? db.alerts.find(
        (a) => a.user_id === currentUser.id && a.status === 'resolved'
      ) ?? null
    : null;

  if (!activeAlert) {
    return (
      <AppShell>
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ShieldCheck
                  className="h-6 w-6 text-[#15803D]"
                  aria-hidden="true"
                />
                <span>No Active SOS Alert</span>
              </CardTitle>
              <CardDescription>
                You are not currently broadcasting an emergency alert.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {latestResolvedAlert ? (
                <div className="rounded-xl border border-[#15803D]/30 bg-[#15803D]/10 p-3 text-sm">
                  <div className="font-bold text-[#166534]">
                    Last alert resolved safely
                  </div>
                  <div className="text-xs text-[#0B1F33]/75 mt-0.5">
                    Resolved{' '}
                    {latestResolvedAlert.resolved_at
                      ? formatTimeAgo(latestResolvedAlert.resolved_at, nowMs)
                      : 'recently'}
                    . Live coordinates are no longer shared.
                  </div>
                </div>
              ) : null}
              <Link href="/" className="block">
                <Button size="lg" className="w-full">
                  Return to Home
                </Button>
              </Link>
            </CardContent>
          </Card>
        </div>
      </AppShell>
    );
  }

  const trail = db.location_updates
    .filter((loc) => loc.alert_id === activeAlert.id)
    .sort((a, b) => a.recorded_at.localeCompare(b.recorded_at));
  const latestLoc = trail.length > 0 ? trail[trail.length - 1] : null;

  const lastUpdatedSec = latestLoc
    ? Math.max(
        0,
        Math.floor((nowMs - new Date(latestLoc.recorded_at).getTime()) / 1000)
      )
    : 0;
  const isStale = activeAlert.is_sharing_location && lastUpdatedSec > 15;

  const recipients = db.alert_recipients.filter(
    (r) => r.alert_id === activeAlert.id
  );
  const statuses = db.responder_status.filter(
    (rs) => rs.alert_id === activeAlert.id
  );
  const anyAcknowledged = statuses.some((s) => s.status !== 'pending');

  const escalateRemainingSec = Math.max(
    0,
    Math.ceil((new Date(activeAlert.escalate_at).getTime() - nowMs) / 1000)
  );

  // Build map markers & trail
  const mapCenter: [number, number] = latestLoc
    ? [latestLoc.lat, latestLoc.lng]
    : [BASE_CENTER.lat, BASE_CENTER.lng];

  const markers: MapMarkerPoint[] = [];
  if (latestLoc && activeAlert.is_sharing_location) {
    markers.push({
      id: currentUser.id,
      lat: latestLoc.lat,
      lng: latestLoc.lng,
      label: `${currentUser.name} (You)`,
      sublabel: `Battery ${latestLoc.battery_pct}%`,
      kind: 'user',
    });
  }

  for (const rs of statuses) {
    if (
      rs.status === 'en_route' &&
      rs.current_lat !== null &&
      rs.current_lng !== null
    ) {
      const resp = db.profiles.find((p) => p.id === rs.responder_id);
      markers.push({
        id: rs.responder_id,
        lat: rs.current_lat,
        lng: rs.current_lng,
        label: resp?.name ?? 'Responder',
        sublabel: 'En Route (~5 m/s)',
        kind: 'responder',
      });
    }
  }

  const trails: MapTrail[] =
    activeAlert.is_sharing_location && trail.length >= 2
      ? [
          {
            id: activeAlert.id,
            points: trail.map((t) => [t.lat, t.lng]),
            color: '#D7263D',
          },
        ]
      : [];

  return (
    <AppShell>
      <div className="space-y-4">
        {/* Status & Escalation Header */}
        <Card className="border-2 border-[#D7263D]/35">
          <CardHeader className="pb-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <AlertStatusBadge
                status={activeAlert.status}
                isSharing={activeAlert.is_sharing_location}
              />
              <EscalatedBadge escalated={Boolean(activeAlert.escalated_at)} />
            </div>
            <CardTitle className="pt-1">Live SOS Coordination</CardTitle>
            <CardDescription>
              Triggered {formatTimeAgo(activeAlert.triggered_at, nowMs)}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {/* Escalation status */}
            <div className="rounded-xl bg-[#F7F7F4] p-3 border border-[#0B1F33]/10">
              {anyAcknowledged ? (
                <div className="flex items-center gap-2 text-sm font-bold text-[#166534]">
                  <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    Responder acknowledged — automatic escalation cancelled.
                  </span>
                </div>
              ) : activeAlert.escalated_at ? (
                <div className="flex items-center gap-2 text-sm font-bold text-[#92400E]">
                  <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    Escalated — secondary contacts added and notified.
                  </span>
                </div>
              ) : (
                <div className="flex items-center justify-between gap-2 text-sm font-bold text-[#92400E]">
                  <span className="flex items-center gap-1.5">
                    <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Secondary escalation in</span>
                  </span>
                  <span className="tabular-nums text-base">
                    {escalateRemainingSec} s
                  </span>
                </div>
              )}
            </div>

            {/* Primary Control Buttons */}
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <Button
                variant="safe"
                size="lg"
                className="w-full"
                onClick={() => resolveMyAlert(activeAlert.id)}
              >
                <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                <span>I&apos;m safe — resolve</span>
              </Button>

              {activeAlert.is_sharing_location ? (
                <Button
                  variant="outline"
                  size="lg"
                  className="w-full"
                  onClick={() => stopSharing(activeAlert.id)}
                >
                  <EyeOff className="h-5 w-5" aria-hidden="true" />
                  <span>Stop sharing</span>
                </Button>
              ) : (
                <Button
                  variant="amber"
                  size="lg"
                  className="w-full"
                  onClick={() => resumeSharing(activeAlert.id)}
                >
                  <Eye className="h-5 w-5" aria-hidden="true" />
                  <span>Resume sharing</span>
                </Button>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Live Map & Telemetry */}
        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2">
                <MapPin className="h-5 w-5" aria-hidden="true" />
                <span>Live Location &amp; Trail</span>
              </CardTitle>
              <Badge variant={isStale ? 'amber' : 'neutral'}>
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {activeAlert.is_sharing_location
                    ? `Last updated ${lastUpdatedSec} s ago`
                    : 'Sharing paused'}
                </span>
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            {isStale ? (
              <div
                role="alert"
                className="flex items-center gap-2 rounded-xl border border-[#D97706]/40 bg-[#D97706]/12 px-3 py-2 text-sm font-bold text-[#92400E]"
              >
                <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  Signal stale ({lastUpdatedSec} s since last telemetry update).
                </span>
              </div>
            ) : null}

            {activeAlert.is_sharing_location ? (
              <LiveMap
                center={mapCenter}
                markers={markers}
                trails={trails}
                heightClassName="h-64"
              />
            ) : (
              <div className="flex h-44 flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#0B1F33]/25 bg-[#F7F7F4] p-4 text-center">
                <EyeOff
                  className="h-8 w-8 text-[#0B1F33]/65 mb-2"
                  aria-hidden="true"
                />
                <p className="font-bold text-sm text-[#0B1F33]">
                  Location sharing stopped
                </p>
                <p className="text-xs text-[#0B1F33]/70 mt-1">
                  Your alert stays open, and responders can no longer read your
                  coordinates.
                </p>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#0B1F33]/75">
              <span>
                Trail points: <strong>{trail.length}</strong>
              </span>
              {latestLoc && activeAlert.is_sharing_location ? (
                <span>
                  {latestLoc.lat.toFixed(5)}, {latestLoc.lng.toFixed(5)}
                </span>
              ) : null}
            </div>

            {/* Battery Override & Stale Test Control */}
            <div className="space-y-2 rounded-xl bg-[#F7F7F4] p-3">
              <div className="flex items-center justify-between text-sm font-bold">
                <span className="flex items-center gap-1.5">
                  <Battery className="h-4 w-4" aria-hidden="true" />
                  <span>Live Battery</span>
                </span>
                <span>
                  {batteryPct}%{' '}
                  {batteryOverride !== null ? '(Override)' : '(Auto)'}
                </span>
              </div>
              <Slider
                aria-label="Live battery override slider"
                min={5}
                max={100}
                value={batteryPct}
                onChange={(e) => setBatteryOverride(Number(e.target.value))}
              />
              <div className="flex items-center justify-between pt-1">
                <button
                  type="button"
                  onClick={() =>
                    setTelemetryPausedForTest(!telemetryPausedForTest)
                  }
                  className="text-xs font-bold text-[#0B1F33] underline cursor-pointer"
                >
                  {telemetryPausedForTest
                    ? 'Resume 3s telemetry uploads'
                    : 'Pause uploads (test 15s stale warning)'}
                </button>
                {batteryOverride !== null ? (
                  <button
                    type="button"
                    onClick={() => setBatteryOverride(null)}
                    className="text-xs font-bold text-[#0B1F33] underline cursor-pointer"
                  >
                    Auto battery
                  </button>
                ) : null}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Responders & Distance / ETA */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Navigation className="h-5 w-5" aria-hidden="true" />
              <span>Trusted Responders ({recipients.length})</span>
            </CardTitle>
            <CardDescription>
              Distance and estimated ETA (~5 m/s) update live as responders move.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {recipients.length === 0 ? (
              <p className="text-sm text-[#0B1F33]/75">
                No trusted contacts configured for this alert.
              </p>
            ) : (
              recipients.map((rec) => {
                const respProfile = db.profiles.find(
                  (p) => p.id === rec.responder_id
                );
                const rs = statuses.find(
                  (s) => s.responder_id === rec.responder_id
                );
                const respLat = rs?.current_lat ?? respProfile?.startLat ?? null;
                const respLng = rs?.current_lng ?? respProfile?.startLng ?? null;

                const distMeters =
                  latestLoc && respLat !== null && respLng !== null
                    ? haversineMeters(
                        latestLoc.lat,
                        latestLoc.lng,
                        respLat,
                        respLng
                      )
                    : null;

                return (
                  <div
                    key={rec.id}
                    className="flex flex-col gap-1.5 rounded-xl border border-[#0B1F33]/15 bg-[#FAF9F6] p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-bold text-base truncate">
                          {respProfile?.name ?? rec.responder_id}
                        </span>
                        <Badge
                          variant={
                            rec.tier === 'primary' ? 'neutral' : 'amber'
                          }
                        >
                          {rec.via_escalation ? 'Secondary (Escalated)' : 'Primary'}
                        </Badge>
                      </div>
                      <ResponderStatusBadge status={rs?.status ?? 'pending'} />
                    </div>

                    {distMeters !== null && activeAlert.is_sharing_location ? (
                      <div className="text-xs font-bold text-[#0B1F33]/75">
                        Distance: {formatDistance(distMeters)} · Estimated ETA:{' '}
                        {formatEstimatedEta(distMeters)} (5 m/s)
                      </div>
                    ) : (
                      <div className="text-xs text-[#0B1F33]/65">
                        {activeAlert.is_sharing_location
                          ? 'Waiting for responder telemetry'
                          : 'Distance hidden while location sharing is off'}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
