// Judge Presentation Demo Screen (/demo)
'use client';

import React, { useEffect, useState } from 'react';
import { SimulationBadge } from '@/components/simulation-badge';
import { EventTimeline } from '@/components/event-timeline';
import { getEventLog } from '@/lib/api';
import { Shield, Sparkles, Smartphone, Play, RotateCcw } from 'lucide-react';

export default function DemoPage() {
  const [events, setEvents] = useState<any[]>([]);
  const [step, setStep] = useState(1);

  useEffect(() => {
    async function loadEvents() {
      const { data } = await getEventLog();
      if (data) setEvents(data);
    }
    loadEvents();
    const interval = setInterval(loadEvents, 3000);
    return () => clearInterval(interval);
  }, []);

  return (
    <main className="min-h-screen bg-[#0B1020] text-slate-100 p-8 flex flex-col justify-between">
      <div>
        {/* Header */}
        <div className="flex items-center justify-between mb-8 max-w-7xl mx-auto">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-rose-500 to-indigo-600 flex items-center justify-center shadow-xl">
              <Shield className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight">SafeCircle · Judge Demo Presentation</h1>
              <p className="text-xs text-slate-400">Multi-Tab Persona Coordination & Escalation Protocol</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <SimulationBadge />
          </div>
        </div>

        {/* Script Card */}
        <div className="max-w-7xl mx-auto mb-8 bg-[#141B30] border border-white/10 rounded-3xl p-6 shadow-2xl">
          <h3 className="text-sm font-bold text-amber-400 mb-2 flex items-center gap-2">
            <Sparkles className="w-4 h-4" /> 90-Second Judge Walkthrough Script
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 text-xs">
            <div className={`p-3 rounded-2xl border ${step === 1 ? 'bg-blue-600/20 border-blue-500 text-white' : 'bg-[#0B1020] border-white/10 text-slate-400'}`}>
              <span className="font-bold text-blue-400 block mb-1">Step 1: SOS Trigger</span>
              Asha holds SOS on her phone. Real-time alert fires instantly with zero database duplicates.
            </div>
            <div className={`p-3 rounded-2xl border ${step === 2 ? 'bg-blue-600/20 border-blue-500 text-white' : 'bg-[#0B1020] border-white/10 text-slate-400'}`}>
              <span className="font-bold text-blue-400 block mb-1">Step 2: Primary Alert</span>
              Priya (Primary Contact) receives push & badge notification instantly.
            </div>
            <div className={`p-3 rounded-2xl border ${step === 3 ? 'bg-blue-600/20 border-blue-500 text-white' : 'bg-[#0B1020] border-white/10 text-slate-400'}`}>
              <span className="font-bold text-blue-400 block mb-1">Step 3: Escalation</span>
              Without acknowledgment, after 30s escalation window, Meera (Secondary) is added automatically.
            </div>
            <div className={`p-3 rounded-2xl border ${step === 4 ? 'bg-blue-600/20 border-blue-500 text-white' : 'bg-[#0B1020] border-white/10 text-slate-400'}`}>
              <span className="font-bold text-blue-400 block mb-1">Step 4: Privacy & Resolve</span>
              Asha stops sharing location or resolves. Coordinates vanish immediately for all responders.
            </div>
          </div>
        </div>

        {/* 3 Phone Frames Side by Side */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 max-w-7xl mx-auto mb-12">
          {/* Phone 1: Asha (User) */}
          <div className="bg-[#141B30] border border-white/10 rounded-3xl p-4 shadow-2xl flex flex-col items-center">
            <div className="w-32 h-6 bg-[#0B1020] rounded-full mb-4 flex items-center justify-center text-[10px] text-slate-400 font-bold">
              Asha (User)
            </div>
            <div className="w-full h-[540px] rounded-2xl overflow-hidden border border-white/10 bg-[#0B1020] relative">
              <iframe src="/login" className="w-full h-full border-0" title="Asha Session" />
            </div>
          </div>

          {/* Phone 2: Priya (Primary Responder) */}
          <div className="bg-[#141B30] border border-white/10 rounded-3xl p-4 shadow-2xl flex flex-col items-center">
            <div className="w-32 h-6 bg-[#0B1020] rounded-full mb-4 flex items-center justify-center text-[10px] text-indigo-400 font-bold">
              Priya (Primary)
            </div>
            <div className="w-full h-[540px] rounded-2xl overflow-hidden border border-white/10 bg-[#0B1020] relative">
              <iframe src="/login" className="w-full h-full border-0" title="Priya Session" />
            </div>
          </div>

          {/* Phone 3: Meera (Secondary Responder) */}
          <div className="bg-[#141B30] border border-white/10 rounded-3xl p-4 shadow-2xl flex flex-col items-center">
            <div className="w-32 h-6 bg-[#0B1020] rounded-full mb-4 flex items-center justify-center text-[10px] text-purple-400 font-bold">
              Meera (Secondary)
            </div>
            <div className="w-full h-[540px] rounded-2xl overflow-hidden border border-white/10 bg-[#0B1020] relative">
              <iframe src="/login" className="w-full h-full border-0" title="Meera Session" />
            </div>
          </div>
        </div>

        {/* Event Timeline Strip */}
        <div className="max-w-7xl mx-auto bg-[#141B30] border border-white/10 rounded-3xl p-6 shadow-2xl">
          <h3 className="text-sm font-bold text-white mb-4 flex items-center gap-2">
            <Smartphone className="w-4 h-4 text-blue-400" /> Live Event Audit Timeline (event_log)
          </h3>
          <EventTimeline events={events} />
        </div>
      </div>
    </main>
  );
}
