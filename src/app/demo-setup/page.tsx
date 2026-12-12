// Demo Setup & Reset Page (/demo-setup)
'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { SimulationBadge } from '@/components/simulation-badge';
import { Toast } from '@/components/toast';
import { Shield, Database, RefreshCw, ArrowLeft, CheckCircle2 } from 'lucide-react';

export default function DemoSetupPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [serviceKey, setServiceKey] = useState('');

  const handleSetupDemo = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/demo-setup', { method: 'POST' });
      const data = await res.json();
      if (data.success) {
        setToast('Demo data seeded successfully in Supabase!');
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
        setToast('Demo data reset successfully in Supabase!');
      } else {
        setToast(data.error || 'Reset failed');
      }
    } catch (err) {
      setToast('Reset request failed');
    }
    setLoading(false);
  };

  return (
    <main className="min-h-screen bg-[#0B1020] text-slate-100 p-6 max-w-md mx-auto flex flex-col justify-between">
      {toast && <Toast message={toast} type="info" onClose={() => setToast(null)} />}

      <div>
        <div className="flex items-center justify-between mb-6">
          <button onClick={() => router.push('/login')} className="text-slate-400 hover:text-white flex items-center gap-1 text-sm">
            <ArrowLeft className="w-4 h-4" /> Back to Login
          </button>
          <SimulationBadge />
        </div>

        <div className="bg-[#141B30] border border-white/10 rounded-3xl p-6 shadow-xl space-y-6">
          <div>
            <h1 className="text-xl font-extrabold text-white mb-2">Supabase Demo Management</h1>
            <p className="text-xs text-slate-400">
              Manage database seed state and demo accounts in Supabase Postgres.
            </p>
          </div>

          <div className="space-y-4">
            <button
              onClick={handleSetupDemo}
              disabled={loading}
              className="w-full py-4 rounded-2xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-lg transition-all"
            >
              <Database className="w-4 h-4" /> Seed / Re-run Demo Setup
            </button>

            <div className="pt-4 border-t border-white/10 space-y-3">
              <label className="text-xs font-bold text-slate-300 block">Reset Demo (Requires Service Role Key)</label>
              <input
                type="password"
                placeholder="SUPABASE_SERVICE_ROLE_KEY"
                value={serviceKey}
                onChange={(e) => setServiceKey(e.target.value)}
                className="w-full bg-[#0B1020] border border-white/10 rounded-xl px-4 py-3 text-xs text-white"
              />
              <button
                onClick={handleResetDemo}
                disabled={loading}
                className="w-full py-3 rounded-2xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs flex items-center justify-center gap-2"
              >
                <RefreshCw className="w-4 h-4" /> Reset All Alerts & Incidents
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-8 text-center text-xs text-slate-500">
        SafeCircle Backend Integration · Supabase Postgres
      </div>
    </main>
  );
}
