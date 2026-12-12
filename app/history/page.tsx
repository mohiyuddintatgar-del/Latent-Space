// History / Event Log Page (/history)
'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { getCurrentProfile, getEventLog } from '@/lib/api';
import { EventTimeline } from '@/components/event-timeline';
import { ArrowLeft, Shield } from 'lucide-react';

export default function HistoryPage() {
  const router = useRouter();
  const [events, setEvents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      const user = await getCurrentProfile();
      if (!user) {
        router.push('/login');
        return;
      }
      const { data } = await getEventLog();
      if (data) setEvents(data);
      setLoading(false);
    }
    load();
  }, [router]);

  return (
    <main className="min-h-screen bg-[#0B1020] text-slate-100 p-6 max-w-md mx-auto flex flex-col justify-between">
      <div>
        <div className="flex items-center justify-between mb-6">
          <button onClick={() => router.back()} className="text-slate-400 hover:text-white flex items-center gap-1 text-sm">
            <ArrowLeft className="w-4 h-4" /> Back
          </button>
          <h1 className="font-extrabold text-white text-base">Event Audit Log</h1>
          <div className="w-6" />
        </div>

        <EventTimeline events={events} />
      </div>

      <div className="mt-8 text-center text-xs text-slate-500">
        SafeCircle Audit Trail · 100% Persisted in Supabase
      </div>
    </main>
  );
}
