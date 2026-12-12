// Contacts Management Page (/contacts)
'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  getCurrentProfile,
  getTrustedContacts,
  getAllResponders,
  addTrustedContact,
  removeTrustedContact,
} from '@/lib/api';
import { Toast } from '@/components/toast';
import { StatusPill } from '@/components/status-pill';
import { BottomSheet } from '@/components/bottom-sheet';
import { Users, Plus, Trash2, ArrowLeft, Shield } from 'lucide-react';
import type { Profile } from '@/lib/types';

export default function ContactsPage() {
  const router = useRouter();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [contacts, setContacts] = useState<any[]>([]);
  const [allResponders, setAllResponders] = useState<Profile[]>([]);
  const [showAdd, setShowAdd] = useState(false);
  const [selectedResponderId, setSelectedResponderId] = useState('');
  const [tier, setTier] = useState<'primary' | 'secondary'>('primary');
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      const user = await getCurrentProfile();
      if (!user) {
        router.push('/login');
        return;
      }
      setProfile(user);

      const { data: cData } = await getTrustedContacts(user.id);
      if (cData) setContacts(cData);

      const { data: rData } = await getAllResponders();
      if (rData) setAllResponders(rData);
    }
    load();
  }, [router]);

  const handleAdd = async () => {
    if (!profile || !selectedResponderId) return;
    const { error } = await addTrustedContact(profile.id, selectedResponderId, tier);
    if (error) {
      setToast(error);
      return;
    }
    setToast('Trusted contact added successfully');
    setShowAdd(false);
    const { data: cData } = await getTrustedContacts(profile.id);
    if (cData) setContacts(cData);
  };

  const handleDelete = async (contactId: string) => {
    const { success, error } = await removeTrustedContact(contactId);
    if (!success) {
      setToast(error || 'Failed to remove contact');
      return;
    }
    setToast('Contact removed');
    setContacts(contacts.filter(c => c.id !== contactId));
  };

  return (
    <main className="min-h-screen bg-[#0B1020] text-slate-100 p-6 max-w-md mx-auto flex flex-col justify-between">
      {toast && <Toast message={toast} type="info" onClose={() => setToast(null)} />}

      <div>
        <div className="flex items-center justify-between mb-6">
          <button onClick={() => router.push('/app')} className="text-slate-400 hover:text-white flex items-center gap-1 text-sm">
            <ArrowLeft className="w-4 h-4" /> Back
          </button>
          <h1 className="font-extrabold text-white text-base">Manage Contacts</h1>
          <button
            onClick={() => setShowAdd(true)}
            className="p-2 rounded-xl bg-blue-600 text-white hover:bg-blue-500"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-3">
          {contacts.map((c) => (
            <div key={c.id} className="p-4 rounded-2xl bg-[#141B30] border border-white/10 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-white text-base">{c.responder?.name}</h3>
                <p className="text-xs text-slate-400 capitalize">{c.responder?.role}</p>
              </div>
              <div className="flex items-center gap-3">
                <StatusPill status={c.tier} />
                <button onClick={() => handleDelete(c.id)} className="text-rose-400 hover:text-rose-300 p-1">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
          {contacts.length === 0 && (
            <p className="text-center text-slate-400 py-8 text-sm">No trusted contacts added yet.</p>
          )}
        </div>
      </div>

      {/* Add Contact Sheet */}
      <BottomSheet isOpen={showAdd} onClose={() => setShowAdd(false)} title="Add Trusted Responder">
        <div className="space-y-4 text-sm">
          <div>
            <label className="text-xs text-slate-400 block mb-1">Select Responder</label>
            <select
              value={selectedResponderId}
              onChange={(e) => setSelectedResponderId(e.target.value)}
              className="w-full bg-[#0B1020] border border-white/10 rounded-xl p-3 text-white"
            >
              <option value="">Select responder...</option>
              {allResponders.map((r) => (
                <option key={r.id} value={r.id}>{r.name}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-xs text-slate-400 block mb-1">Tier</label>
            <select
              value={tier}
              onChange={(e) => setTier(e.target.value as any)}
              className="w-full bg-[#0B1020] border border-white/10 rounded-xl p-3 text-white"
            >
              <option value="primary">Primary (Notified Immediately)</option>
              <option value="secondary">Secondary (Notified on Escalation)</option>
            </select>
          </div>

          <button
            onClick={handleAdd}
            className="w-full py-3 rounded-xl bg-blue-600 text-white font-bold text-sm"
          >
            Add Contact
          </button>
        </div>
      </BottomSheet>
    </main>
  );
}
