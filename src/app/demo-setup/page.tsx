'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  CheckCircle2,
  FlaskConical,
  MapPin,
  RotateCcw,
  Shield,
  Users,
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
import { DEMO_PASSWORD } from '@/lib/demo-seed';

export default function DemoSetupPage() {
  const router = useRouter();
  const { db, resetDemo, loginQuickAccount } = useSafeCircle();
  const [resetDoneAt, setResetDoneAt] = useState<string | null>(null);

  const users = db.profiles.filter((p) => p.role === 'user');
  const responders = db.profiles.filter((p) => p.role === 'responder');

  const handleReset = () => {
    resetDemo();
    setResetDoneAt(new Date().toLocaleTimeString());
  };

  return (
    <AppShell>
      <div className="space-y-4">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FlaskConical className="h-5 w-5" aria-hidden="true" />
              <span>Demo Setup &amp; Reset</span>
            </CardTitle>
            <CardDescription>
              All 6 accounts run locally in demo mode with cross-tab live sync.
              Password for all accounts: <code>{DEMO_PASSWORD}</code>.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl bg-[#F7F7F4] p-2.5 border border-[#0B1F33]/10">
                <div className="text-lg font-bold text-[#0B1F33]">
                  {db.alerts.filter((a) => a.status === 'active').length}
                </div>
                <div className="text-xs text-[#0B1F33]/70">Active SOS</div>
              </div>
              <div className="rounded-xl bg-[#F7F7F4] p-2.5 border border-[#0B1F33]/10">
                <div className="text-lg font-bold text-[#0B1F33]">
                  {db.incidents.filter((i) => i.status === 'open').length}
                </div>
                <div className="text-xs text-[#0B1F33]/70">Open Incidents</div>
              </div>
              <div className="rounded-xl bg-[#F7F7F4] p-2.5 border border-[#0B1F33]/10">
                <div className="text-lg font-bold text-[#0B1F33]">
                  {db.event_log.length}
                </div>
                <div className="text-xs text-[#0B1F33]/70">Events</div>
              </div>
            </div>

            <Button
              variant="sos"
              size="lg"
              className="w-full"
              onClick={handleReset}
            >
              <RotateCcw className="h-5 w-5" aria-hidden="true" />
              <span>Reset demo data</span>
            </Button>

            {resetDoneAt ? (
              <div
                role="status"
                className="flex items-center gap-2 rounded-xl border border-[#15803D]/30 bg-[#15803D]/10 px-3 py-2 text-sm font-bold text-[#166534]"
              >
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  Demo data reset at {resetDoneAt}. Active alerts cleared and
                  default contacts restored.
                </span>
              </div>
            ) : null}
          </CardContent>
        </Card>

        {/* Demo Accounts & Geography */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-5 w-5" aria-hidden="true" />
              <span>Users &amp; Trusted Circles</span>
            </CardTitle>
            <CardDescription>
              Asha &amp; Ravi start 60 m apart (group into one incident within
              150 m). Neha starts 2 km away (opens a separate incident).
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {users.map((u) => {
              const links = db.trusted_contacts.filter(
                (tc) => tc.user_id === u.id
              );
              const primary = links
                .filter((l) => l.tier === 'primary')
                .map((l) => db.profiles.find((p) => p.id === l.contact_id)?.name)
                .filter(Boolean);
              const secondary = links
                .filter((l) => l.tier === 'secondary')
                .map((l) => db.profiles.find((p) => p.id === l.contact_id)?.name)
                .filter(Boolean);

              return (
                <div
                  key={u.id}
                  className="rounded-xl border border-[#0B1F33]/15 bg-[#FAF9F6] p-3 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-base">{u.name}</span>
                        <Badge variant="neutral">User</Badge>
                      </div>
                      <p className="text-xs text-[#0B1F33]/70">{u.email}</p>
                    </div>
                    <Button
                      size="sm"
                      onClick={() => {
                        loginQuickAccount(u.id);
                        router.push('/');
                      }}
                    >
                      Open as {u.name}
                    </Button>
                  </div>
                  <div className="text-xs text-[#0B1F33]/80 space-y-0.5">
                    <div className="flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>
                        Start: {u.startLat.toFixed(4)}, {u.startLng.toFixed(4)}{' '}
                        ({u.phoneLabel})
                      </span>
                    </div>
                    <div>
                      <strong>Primary:</strong> {primary.join(', ') || 'None'} ·{' '}
                      <strong>Secondary:</strong>{' '}
                      {secondary.join(', ') || 'None'}
                    </div>
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Shield className="h-5 w-5" aria-hidden="true" />
              <span>Responder Accounts</span>
            </CardTitle>
            <CardDescription>
              Open a second browser tab and sign in as Priya, Kiran, or Meera to
              see live alerts, escalation, and incident grouping.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {responders.map((r) => (
              <div
                key={r.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-[#0B1F33]/15 bg-[#FAF9F6] p-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-base">{r.name}</span>
                    <Badge variant="amber">Responder</Badge>
                  </div>
                  <p className="truncate text-xs text-[#0B1F33]/70">
                    {r.email}
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    loginQuickAccount(r.id);
                    router.push('/responder');
                  }}
                >
                  Open as {r.name}
                </Button>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
