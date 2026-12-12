// Login Page (/login)
'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { signInPersona, addTrustedContact, getAllResponders } from '@/lib/api';
import { PersonaCard } from '@/components/persona-card';
import { SimulationBadge } from '@/components/simulation-badge';
import { ThemeToggle } from '@/components/theme-toggle';
import { Shield, Sparkles, Database, RefreshCw } from 'lucide-react';
import { Toast } from '@/components/toast';

const PERSONAS = [
  { name: 'Asha', role: 'user' as const, email: 'asha@demo.local', desc: 'Primary user with 2 trusted contacts' },
  { name: 'Ravi', role: 'user' as const, email: 'ravi@demo.local', desc: 'User 60m away from Asha (incident grouping test)' },
  { name: 'Neha', role: 'user' as const, email: 'neha@demo.local', desc: 'User 2km away (separate incident test)' },
  { name: 'Priya', role: 'responder' as const, email: 'priya@demo.local', desc: 'Primary responder for Asha & Ravi' },
  { name: 'Kiran', role: 'responder' as const, email: 'kiran@demo.local', desc: 'Primary responder for Ravi & Neha' },
  { name: 'Meera', role: 'responder' as const, email: 'meera@demo.local', desc: 'Secondary contact for escalation test' },
];

export default function LoginPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [serviceKey, setServiceKey] = useState('');
  const [showDev, setShowDev] = useState(false);

  const handleSelectPersona = async (name: string, role: string) => {
    setLoading(true);
    const { profile, error } = await signInPersona(name);
    setLoading(false);

    if (error || !profile) {
      setToast(error || 'Sign in failed. Did you run /api/demo-setup?');
      return;
    }

    if (role === 'user') {
      router.push('/app');
    } else {
      router.push('/responder');
    }
  };

  const handleSetupDemo = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/demo-setup', { method: 'POST' });
      const data = await res.json();
      if (data.success) {
        setToast('Demo data seeded successfully!');
      } else {
        setToast(data.error || 'Demo setup failed');
      }
    } catch (err) {
      setToast('Failed to connect to demo setup API');
    }
    setLoading(false);
  };

  const handleResetDemo = async () => {
    if (!serviceKey) {
      setToast('Enter service role key for reset');
      return;
    }
    setLoading(true);
    try {
      const res = await fetch('/api/demo-reset', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${serviceKey}` },
      });
      const data = await res.json();
      if (data.success) {
        setToast('Demo reset successfully!');
      } else {
        setToast(data.error || 'Reset failed');
      }
    } catch (err) {
      setToast('Reset request failed');
    }
    setLoading(false);
  };

  return (
    <div className="min-h-screen bg-[#0B1020] text-slate-100 flex flex-col justify-between p-6 max-w-md mx-auto">
      {toast && <Toast message={toast} type="info" onClose={() => setToast(null)} />}

      <div>
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-rose-500 to-indigo-600 flex items-center justify-center shadow-lg">
              <Shield className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold tracking-tight">SafeCircle</h1>
              <p className="text-xs text-slate-400">Emergency SOS & Coordination</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <SimulationBadge />
            <ThemeToggle />
          </div>
        </div>

        <div className="mb-6 bg-[#141B30] border border-white/10 rounded-2xl p-4">
          <h2 className="text-sm font-bold text-white mb-1 flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-amber-400" /> Multi-Tab Demo
          </h2>
          <p className="text-xs text-slate-400">
            Open multiple browser tabs and sign in as different users or responders simultaneously. Each tab maintains an independent session in <code className="text-blue-400">sessionStorage</code>.
          </p>
        </div>

        <h3 className="text-sm font-semibold text-slate-300 uppercase tracking-wider mb-3">
          Select Persona to Sign In
        </h3>

        <div className="space-y-3 mb-6">
          {PERSONAS.map((p) => (
            <div key={p.name} onClick={() => handleSelectPersona(p.name, p.role)} className="cursor-pointer">
              <div className="p-4 rounded-2xl bg-[#141B30] border border-white/10 hover:border-blue-500/50 transition-all flex items-center justify-between group">
                <div className="flex items-center gap-3">
                  <div className={`w-11 h-11 rounded-full flex items-center justify-center font-bold text-base ${
                    p.role === 'responder' ? 'bg-indigo-500/20 text-indigo-400' : 'bg-rose-500/20 text-rose-400'
                  }`}>
                    {p.name[0]}
                  </div>
                  <div>
                    <h4 className="font-bold text-white text-base group-hover:text-blue-400 transition-colors">{p.name}</h4>
                    <p className="text-xs text-slate-400">{p.desc}</p>
                  </div>
                </div>
                <span className={`text-[10px] px-2.5 py-1 rounded-full font-bold uppercase tracking-wider ${
                  p.role === 'responder' ? 'bg-indigo-500/10 text-indigo-400' : 'bg-rose-500/10 text-rose-400'
                }`}>
                  {p.role}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="space-y-3 pt-4 border-t border-white/10">
        <button
          onClick={handleSetupDemo}
          disabled={loading}
          className="w-full py-3 rounded-2xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-lg transition-all"
        >
          <Database className="w-4 h-4" /> Set Up Demo Data (/api/demo-setup)
        </button>

        <button
          onClick={() => setShowDev(!showDev)}
          className="w-full text-xs text-slate-400 hover:text-slate-200 text-center py-1"
        >
          {showDev ? 'Hide Admin Reset' : 'Show Admin Reset (Demo Judge)'}
        </button>

        {showDev && (
          <div className="space-y-2 p-3 bg-[#141B30] border border-white/10 rounded-xl">
            <input
              type="password"
              placeholder="Enter SUPABASE_SERVICE_ROLE_KEY"
              value={serviceKey}
              onChange={(e) => setServiceKey(e.target.value)}
              className="w-full bg-[#0B1020] border border-white/10 rounded-lg px-3 py-2 text-xs text-white"
            />
            <button
              onClick={handleResetDemo}
              disabled={loading}
              className="w-full py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs flex items-center justify-center gap-2"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Reset Demo Data (/api/demo-reset)
            </button>
          </div>
        )}

        <div className="text-center text-[11px] text-slate-500">
          SafeCircle Hackathon PS04 · All emergencies are simulated.
        </div>
      </div>
    </div>
  );
}
