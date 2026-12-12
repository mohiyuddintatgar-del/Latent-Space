'use client';

import Link from 'next/link';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  Navigation,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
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
import { getVisibleEventLog } from '@/lib/demo-store';
import { EventType } from '@/lib/types';

function eventIcon(type: EventType) {
  switch (type) {
    case 'sos_triggered':
    case 'incident_created':
    case 'incident_joined':
      return <ShieldAlert className="h-4 w-4 text-[#D7263D]" aria-hidden="true" />;
    case 'escalated':
      return <AlertTriangle className="h-4 w-4 text-[#D97706]" aria-hidden="true" />;
    case 'responder_acknowledged':
      return <CheckCircle2 className="h-4 w-4 text-[#D97706]" aria-hidden="true" />;
    case 'responder_en_route':
      return <Navigation className="h-4 w-4 text-[#D97706]" aria-hidden="true" />;
    case 'responder_resolved':
    case 'alert_resolved':
    case 'incident_closed':
      return <ShieldCheck className="h-4 w-4 text-[#15803D]" aria-hidden="true" />;
    case 'sharing_stopped':
      return <EyeOff className="h-4 w-4 text-[#D97706]" aria-hidden="true" />;
    case 'sharing_resumed':
      return <Eye className="h-4 w-4 text-[#0B1F33]" aria-hidden="true" />;
    case 'contact_updated':
      return <Users className="h-4 w-4 text-[#0B1F33]" aria-hidden="true" />;
    case 'demo_reset':
      return <RotateCcw className="h-4 w-4 text-[#0B1F33]" aria-hidden="true" />;
  }
}

export default function HistoryPage() {
  const { hydrated, db, currentUser } = useSafeCircle();

  if (!hydrated) {
    return (
      <AppShell>
        <div className="py-12 text-center text-sm font-bold text-[#0B1F33]/70">
          Loading event timeline…
        </div>
      </AppShell>
    );
  }

  if (!currentUser) {
    return (
      <AppShell>
        <Card>
          <CardHeader>
            <CardTitle>Event History</CardTitle>
            <CardDescription>
              Sign in to view the timestamped timeline of SOS events for your
              account.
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

  const events = getVisibleEventLog(db, currentUser);

  return (
    <AppShell>
      <div className="space-y-4">
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2">
                <Clock className="h-5 w-5" aria-hidden="true" />
                <span>Event Timeline</span>
              </CardTitle>
              <Badge variant="neutral">{events.length} events</Badge>
            </div>
            <CardDescription>
              Chronological audit trail visible to {currentUser.name} (
              {currentUser.role}).
            </CardDescription>
          </CardHeader>
          <CardContent>
            {events.length === 0 ? (
              <p className="text-sm text-[#0B1F33]/75">
                No events recorded for this account yet.
              </p>
            ) : (
              <ol className="space-y-3 border-l-2 border-[#0B1F33]/15 pl-4">
                {events.map((evt) => {
                  const date = new Date(evt.created_at);
                  const timeStr = date.toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit',
                  });
                  const dateStr = date.toLocaleDateString();

                  return (
                    <li key={evt.id} className="relative">
                      <span className="absolute -left-[25px] top-1 flex h-5 w-5 items-center justify-center rounded-full border border-[#0B1F33]/20 bg-white">
                        {eventIcon(evt.event_type)}
                      </span>
                      <div className="rounded-xl border border-[#0B1F33]/12 bg-[#FAF9F6] p-3">
                        <div className="flex flex-wrap items-center justify-between gap-1 text-xs text-[#0B1F33]/65">
                          <span className="font-bold uppercase tracking-wide">
                            {evt.event_type.replaceAll('_', ' ')}
                          </span>
                          <time dateTime={evt.created_at}>
                            {dateStr} · {timeStr}
                          </time>
                        </div>
                        <p className="mt-1 text-sm font-bold text-[#0B1F33] leading-snug">
                          {evt.summary}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
