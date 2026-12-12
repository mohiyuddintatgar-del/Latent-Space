// Login Page (/login)
'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { signInPersona } from '@/lib/api';
import { SimulationBadge } from '@/components/simulation-badge';
import { ThemeToggle } from '@/components/theme-toggle';
import { Shield, Sparkles } from 'lucide-react';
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
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const signIn = async () => {
    setLoading(true);
    const { profile, error } = await signInPersona(email.trim(), password);
    setLoading(false);

    if (error || !profile) {
      setToast(error || 'Sign in failed.');
      return;
    }

    if (profile.role === 'user') {
      router.push('/app');
    } else {
      router.push('/responder');
    }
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

        <form className="space-y-4 mb-8" onSubmit={event => { event.preventDefault(); void signIn(); }}>
          <label className="block text-sm">Email
            <input type="email" autoComplete="username" required value={email} onChange={e => setEmail(e.target.value)}
              className="mt-2 block w-full rounded-xl border border-white/20 bg-slate-900 p-3" />
          </label>
          <label className="block text-sm">Password
            <input type="password" autoComplete="current-password" required value={password} onChange={e => setPassword(e.target.value)}
              className="mt-2 block w-full rounded-xl border border-white/20 bg-slate-900 p-3" />
          </label>
          <button disabled={loading} className="w-full rounded-xl bg-indigo-600 p-3 font-bold disabled:opacity-50">
            {loading ? 'Signing in…' : 'Sign in'}
          </button>
        </form>
        <h3 className="mb-3 text-sm font-semibold text-slate-300">Choose a demo email</h3>
        <div className="grid grid-cols-3 gap-2">
          {PERSONAS.map(p => <button key={p.email} onClick={() => setEmail(p.email)}
            className="rounded-xl border border-white/10 p-3">{p.name}
            <span className="block text-xs text-slate-400">{p.role}</span></button>)}
        </div>
      </div>
    </div>
  );
}
