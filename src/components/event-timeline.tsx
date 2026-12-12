// Event Timeline component
import React from 'react';
import { Clock, Shield, AlertTriangle, CheckCircle, Navigation } from 'lucide-react';

export function EventTimeline({ events = [] }: { events: Array<{ id: string; event_type: string; message: string; created_at: string; profiles?: { name: string } | null }> }) {
  if (events.length === 0) {
    return <p className="text-slate-400 text-sm text-center py-4">No events recorded yet.</p>;
  }

  return (
    <div className="space-y-3 relative before:absolute before:inset-0 before:left-3.5 before:w-0.5 before:bg-white/10">
      {events.map((ev) => (
        <div key={ev.id} className="relative flex items-start gap-3 pl-8">
          <div className="absolute left-2 -translate-x-1/2 w-3 h-3 rounded-full bg-blue-500 border-2 border-[#0B1020]" />
          <div className="bg-[#141B30] border border-white/10 rounded-xl p-3 flex-1 shadow-sm">
            <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
              <span className="font-semibold text-slate-200">{ev.event_type.replace('_', ' ')}</span>
              <span>{new Date(ev.created_at).toLocaleTimeString()}</span>
            </div>
            <p className="text-sm text-slate-300">{ev.message}</p>
            {ev.profiles?.name && (
              <span className="inline-block mt-1.5 text-[11px] px-2 py-0.5 rounded bg-blue-500/10 text-blue-400 font-medium">
                Actor: {ev.profiles.name}
              </span>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
