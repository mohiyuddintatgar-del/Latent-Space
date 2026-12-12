'use client';

import Link from 'next/link';
import {
  AlertTriangle,
  Battery,
  CheckCircle2,
  Clock,
  EyeOff,
  MapPin,
  Navigation,
  Radio,
  ShieldCheck,
  Sparkles,
  Users,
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
import {
  AlertStatusBadge,
  ResponderStatusBadge,
} from '@/components/ui/status-pill';
import { getAuthorizedResponderIncidents } from '@/lib/demo-store';
import { BASE_CENTER, formatDistance, formatTimeAgo } from '@/lib/geo';

export default function ResponderDashboardPage() {
  const {
    hydrated,
    db,
    currentUser,
    nowMs,
    setResponderProgress,
    clearIncidentNewBadge,
  } = useSafeCircle();

  if (!hydrated) {
    return (
      <AppShell>
        <div className="py-12 text-center text-sm font-bold text-[#0B1F33]/70">
          Loading responder dashboard…
        </div>
      </AppShell>
    );
  }

  if (!currentUser || currentUser.role !== 'responder') {
    return (
      <AppShell>
        <Card>
          <CardHeader>
            <CardTitle>Responder Dashboard</CardTitle>
            <CardDescription>
              Sign in as a Responder (Priya, Kiran, or Meera) to view assigned
              incidents and respond to SOS alerts.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5">
            <Link href="/login" className="block">
              <Button className="w-full" size="lg">
                Sign in as a Responder
              </Button>
            </Link>
          </CardContent>
        </Card>
      </AppShell>
    );
  }

  const incidentCards = getAuthorizedResponderIncidents(db, currentUser.id);
  const openCards = incidentCards.filter((c) => c.incident.status === 'open');
  const closedCards = incidentCards.filter(
    (c) => c.incident.status === 'closed'
  );

  return (
    <AppShell>
      <div className="space-y-4">
        <div className="rounded-2xl border border-[#0B1F33]/15 bg-white p-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h1 className="text-xl font-bold text-[#0B1F33] flex items-center gap-2">
                <Radio className="h-5 w-5 text-[#D7263D]" aria-hidden="true" />
                <span>Responder Console</span>
              </h1>
              <p className="text-xs text-[#0B1F33]/75 mt-0.5">
                Signed in as <strong>{currentUser.name}</strong> · Showing
                only alerts where you are an authorized recipient.
              </p>
            </div>
            <Badge variant={openCards.length > 0 ? 'danger' : 'safe'}>
              {openCards.length} Open
            </Badge>
          </div>
        </div>

        {incidentCards.length === 0 ? (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ShieldCheck
                  className="h-6 w-6 text-[#15803D]"
                  aria-hidden="true"
                />
                <span>All Clear — No Assigned Alerts</span>
              </CardTitle>
              <CardDescription>
                You will see an incident card here immediately when a trusted
                circle member triggers SOS (or after escalation if you are a
                secondary contact).
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Link href="/demo-setup">
                <Button variant="outline" className="w-full">
                  Open Demo Setup &amp; Multi-Tab Guide
                </Button>
              </Link>
            </CardContent>
          </Card>
        ) : null}

        {/* Open Incidents */}
        {openCards.map((card) => {
          const markers: MapMarkerPoint[] = [];
          const trails: MapTrail[] = [];

          for (const m of card.members) {
            if (m.latestLocation) {
              markers.push({
                id: m.alert.id,
                lat: m.latestLocation.lat,
                lng: m.latestLocation.lng,
                label: m.userProfile.name,
                sublabel: `Battery ${m.latestLocation.battery_pct}%`,
                kind: 'user',
              });
              if (m.trail.length >= 2) {
                trails.push({
                  id: m.alert.id,
                  points: m.trail.map((pt) => [pt.lat, pt.lng]),
                  color: '#D7263D',
                });
              }
            }
            if (
              m.myStatus?.status === 'en_route' &&
              m.myStatus.current_lat !== null &&
              m.myStatus.current_lng !== null
            ) {
              markers.push({
                id: `${currentUser.id}-${m.alert.id}`,
                lat: m.myStatus.current_lat,
                lng: m.myStatus.current_lng,
                label: `${currentUser.name} (You)`,
                sublabel: `En Route to ${m.userProfile.name}`,
                kind: 'responder',
              });
            }
          }

          if (card.representativeLocation && card.members.length > 1) {
            markers.push({
              id: `rep-${card.incident.id}`,
              lat: card.representativeLocation.lat,
              lng: card.representativeLocation.lng,
              label: 'Group Mean',
              sublabel: 'Representative location of visible members',
              kind: 'representative',
            });
          }

          const mapCenter: [number, number] = card.representativeLocation
            ? [
                card.representativeLocation.lat,
                card.representativeLocation.lng,
              ]
            : [BASE_CENTER.lat, BASE_CENTER.lng];

          return (
            <Card
              key={card.incident.id}
              className="border-2 border-[#D7263D]/35"
            >
              <CardHeader className="pb-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Badge variant="danger">
                      <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Open Incident</span>
                    </Badge>
                    <Badge variant="neutral">
                      <Users className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        {card.members.length}{' '}
                        {card.members.length === 1 ? 'person' : 'people'}
                      </span>
                    </Badge>
                  </div>

                  {card.notification?.has_new_person ? (
                    <button
                      type="button"
                      onClick={() => clearIncidentNewBadge(card.incident.id)}
                      className="inline-flex items-center gap-1 rounded-full border border-[#D97706]/40 bg-[#D97706]/15 px-2.5 py-1 text-xs font-bold text-[#92400E] cursor-pointer"
                      title="Tap to dismiss new person badge"
                    >
                      <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>New person · Tap to dismiss</span>
                    </button>
                  ) : null}
                </div>
                <CardDescription className="pt-1">
                  Opened {formatTimeAgo(card.incident.created_at, nowMs)}
                </CardDescription>
              </CardHeader>

              <CardContent className="space-y-4">
                {/* Incident Map (only authorized sharing coordinates) */}
                {card.representativeLocation ? (
                  <div className="space-y-1.5">
                    <LiveMap
                      center={mapCenter}
                      markers={markers}
                      trails={trails}
                      heightClassName="h-60"
                    />
                    <div className="flex items-center justify-between text-xs text-[#0B1F33]/75">
                      <span className="flex items-center gap-1 font-bold">
                        <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>
                          Representative: {card.representativeLocation.lat.toFixed(4)},{' '}
                          {card.representativeLocation.lng.toFixed(4)}
                        </span>
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="flex h-36 flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#0B1F33]/25 bg-[#F7F7F4] p-3 text-center">
                    <EyeOff
                      className="h-6 w-6 text-[#0B1F33]/65 mb-1.5"
                      aria-hidden="true"
                    />
                    <p className="text-sm font-bold text-[#0B1F33]">
                      Coordinates hidden
                    </p>
                    <p className="text-xs text-[#0B1F33]/70">
                      No active member in this incident is currently sharing
                      location.
                    </p>
                  </div>
                )}

                {/* Per-Alert Separate Status Controls */}
                <div className="space-y-3">
                  {card.members.map((m) => {
                    const currentProgress = m.myStatus?.status ?? 'pending';
                    const lastLoc = m.latestLocation;
                    const lastSec = lastLoc
                      ? Math.max(
                          0,
                          Math.floor(
                            (nowMs - new Date(lastLoc.recorded_at).getTime()) /
                              1000
                          )
                        )
                      : null;
                    const isStale = lastSec !== null && lastSec > 15;

                    return (
                      <div
                        key={m.alert.id}
                        className="rounded-xl border border-[#0B1F33]/18 bg-[#FAF9F6] p-3 space-y-2.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="text-base font-bold text-[#0B1F33]">
                                {m.userProfile.name}
                              </span>
                              <Badge
                                variant={
                                  m.recipient.via_escalation
                                    ? 'amber'
                                    : 'neutral'
                                }
                              >
                                {m.recipient.via_escalation
                                  ? 'Escalated (2°)'
                                  : 'Primary (1°)'}
                              </Badge>
                            </div>
                            <p className="text-xs text-[#0B1F33]/70 mt-0.5">
                              SOS {formatTimeAgo(m.alert.triggered_at, nowMs)}
                            </p>
                          </div>

                          <div className="flex flex-col items-end gap-1">
                            <AlertStatusBadge
                              status={m.alert.status}
                              isSharing={m.alert.is_sharing_location}
                            />
                            <ResponderStatusBadge status={currentProgress} />
                          </div>
                        </div>

                        {/* Telemetry & Distance/ETA */}
                        {lastLoc ? (
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-bold text-[#0B1F33]/80">
                            <span className="flex items-center gap-1">
                              <Battery
                                className="h-3.5 w-3.5"
                                aria-hidden="true"
                              />
                              <span>{lastLoc.battery_pct}%</span>
                            </span>
                            <span className="flex items-center gap-1">
                              <Clock
                                className="h-3.5 w-3.5"
                                aria-hidden="true"
                              />
                              <span
                                className={isStale ? 'text-[#92400E]' : ''}
                              >
                                {lastSec} s ago
                                {isStale ? ' (Stale)' : ''}
                              </span>
                            </span>
                            {m.distanceMeters !== null && m.etaText ? (
                              <span className="flex items-center gap-1">
                                <Navigation
                                  className="h-3.5 w-3.5"
                                  aria-hidden="true"
                                />
                                <span>
                                  {formatDistance(m.distanceMeters)} · Est. ETA{' '}
                                  {m.etaText} (5 m/s)
                                </span>
                              </span>
                            ) : null}
                          </div>
                        ) : (
                          <div className="flex items-center gap-1.5 text-xs font-bold text-[#92400E]">
                            <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>
                              {m.alert.status === 'resolved'
                                ? 'Alert resolved — coordinates removed'
                                : 'Location hidden by user'}
                            </span>
                          </div>
                        )}

                        {/* Separate Responder Controls for this specific alert */}
                        {m.alert.status === 'active' ? (
                          <div className="grid grid-cols-3 gap-2 pt-1">
                            <Button
                              size="sm"
                              variant={
                                currentProgress === 'acknowledged'
                                  ? 'default'
                                  : 'outline'
                              }
                              onClick={() =>
                                setResponderProgress(m.alert.id, 'acknowledged')
                              }
                              className="px-2 text-xs"
                            >
                              <CheckCircle2
                                className="h-3.5 w-3.5 shrink-0"
                                aria-hidden="true"
                              />
                              <span>Ack</span>
                            </Button>

                            <Button
                              size="sm"
                              variant={
                                currentProgress === 'en_route'
                                  ? 'amber'
                                  : 'outline'
                              }
                              onClick={() =>
                                setResponderProgress(m.alert.id, 'en_route')
                              }
                              className="px-2 text-xs"
                            >
                              <Navigation
                                className="h-3.5 w-3.5 shrink-0"
                                aria-hidden="true"
                              />
                              <span>En Route</span>
                            </Button>

                            <Button
                              size="sm"
                              variant={
                                currentProgress === 'resolved'
                                  ? 'safe'
                                  : 'outline'
                              }
                              onClick={() =>
                                setResponderProgress(m.alert.id, 'resolved')
                              }
                              className="px-2 text-xs"
                            >
                              <ShieldCheck
                                className="h-3.5 w-3.5 shrink-0"
                                aria-hidden="true"
                              />
                              <span>Resolved</span>
                            </Button>
                          </div>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          );
        })}

        {/* Closed / Resolved Incidents */}
        {closedCards.length > 0 ? (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <ShieldCheck
                  className="h-5 w-5 text-[#15803D]"
                  aria-hidden="true"
                />
                <span>Resolved Incidents ({closedCards.length})</span>
              </CardTitle>
              <CardDescription>
                Coordinates are no longer accessible once resolved.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {closedCards.map((card) => (
                <div
                  key={card.incident.id}
                  className="flex items-center justify-between rounded-xl border border-[#0B1F33]/12 bg-[#FAF9F6] px-3 py-2.5 text-sm"
                >
                  <div>
                    <div className="font-bold">
                      {card.members.map((m) => m.userProfile.name).join(', ')}
                    </div>
                    <div className="text-xs text-[#0B1F33]/70">
                      Closed{' '}
                      {card.incident.closed_at
                        ? formatTimeAgo(card.incident.closed_at, nowMs)
                        : 'recently'}
                    </div>
                  </div>
                  <Badge variant="safe">Closed</Badge>
                </div>
              ))}
            </CardContent>
          </Card>
        ) : null}
      </div>
    </AppShell>
  );
}
