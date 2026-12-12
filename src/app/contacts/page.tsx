'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeftRight,
  Plus,
  Shield,
  Trash2,
  UserCheck,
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
import { ContactTier } from '@/lib/types';

export default function ContactsPage() {
  const { hydrated, db, currentUser, saveContact, deleteContact } =
    useSafeCircle();
  const [selectedResponderId, setSelectedResponderId] = useState<string>('');
  const [selectedTier, setSelectedTier] = useState<ContactTier>('primary');

  if (!hydrated) {
    return (
      <AppShell>
        <div className="py-12 text-center text-sm font-bold text-[#0B1F33]/70">
          Loading contacts…
        </div>
      </AppShell>
    );
  }

  if (!currentUser || currentUser.role !== 'user') {
    return (
      <AppShell>
        <Card>
          <CardHeader>
            <CardTitle>Trusted Contacts</CardTitle>
            <CardDescription>
              Sign in as a User (Asha, Ravi, or Neha) to manage primary and
              secondary trusted contacts.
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

  const allResponders = db.profiles.filter((p) => p.role === 'responder');
  const myLinks = db.trusted_contacts.filter(
    (tc) => tc.user_id === currentUser.id
  );
  const linkedIds = new Set(myLinks.map((tc) => tc.contact_id));
  const availableResponders = allResponders.filter((r) => !linkedIds.has(r.id));

  const effectiveSelectedId =
    selectedResponderId && availableResponders.some((r) => r.id === selectedResponderId)
      ? selectedResponderId
      : availableResponders[0]?.id ?? '';

  const primaryLinks = myLinks.filter((tc) => tc.tier === 'primary');
  const secondaryLinks = myLinks.filter((tc) => tc.tier === 'secondary');

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!effectiveSelectedId) return;
    saveContact(effectiveSelectedId, selectedTier);
    setSelectedResponderId('');
  };

  const renderLinkRow = (
    linkId: string,
    contactId: string,
    tier: ContactTier
  ) => {
    const profile = db.profiles.find((p) => p.id === contactId);
    const nextTier: ContactTier = tier === 'primary' ? 'secondary' : 'primary';

    return (
      <div
        key={linkId}
        className="flex flex-col gap-2.5 rounded-xl border border-[#0B1F33]/15 bg-[#FAF9F6] p-3"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-base font-bold text-[#0B1F33]">
                {profile?.name ?? contactId}
              </span>
              <Badge variant={tier === 'primary' ? 'danger' : 'amber'}>
                {tier === 'primary' ? 'Primary' : 'Secondary'}
              </Badge>
            </div>
            <p className="truncate text-xs text-[#0B1F33]/70 mt-0.5">
              {profile?.email}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="flex-1"
            onClick={() => saveContact(contactId, nextTier)}
          >
            <ArrowLeftRight className="h-4 w-4" aria-hidden="true" />
            <span>
              Move to {nextTier === 'primary' ? 'Primary' : 'Secondary'}
            </span>
          </Button>
          <Button
            type="button"
            variant="subtle"
            size="icon"
            aria-label={`Remove ${profile?.name ?? 'contact'}`}
            onClick={() => deleteContact(linkId)}
          >
            <Trash2 className="h-4 w-4 text-[#B81D31]" aria-hidden="true" />
          </Button>
        </div>
      </div>
    );
  };

  return (
    <AppShell>
      <div className="space-y-4">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-5 w-5" aria-hidden="true" />
              <span>Trusted Contacts</span>
            </CardTitle>
            <CardDescription>
              Primary contacts receive SOS alerts immediately. Secondary
              contacts are notified automatically only if no primary responder
              acknowledges in time.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {availableResponders.length > 0 ? (
              <form onSubmit={handleAdd} className="space-y-3">
                <div className="space-y-1.5">
                  <label
                    htmlFor="responder-select"
                    className="text-sm font-bold text-[#0B1F33]"
                  >
                    Choose responder account
                  </label>
                  <select
                    id="responder-select"
                    value={effectiveSelectedId}
                    onChange={(e) => setSelectedResponderId(e.target.value)}
                    className="flex min-h-[48px] w-full rounded-xl border-2 border-[#0B1F33]/20 bg-white px-3 text-base font-bold text-[#0B1F33]"
                  >
                    {availableResponders.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name} ({r.email})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedTier('primary')}
                    className={`min-h-[48px] rounded-xl border-2 text-sm font-bold cursor-pointer ${
                      selectedTier === 'primary'
                        ? 'border-[#0B1F33] bg-[#0B1F33] text-white'
                        : 'border-[#0B1F33]/20 bg-white text-[#0B1F33]'
                    }`}
                  >
                    Primary
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedTier('secondary')}
                    className={`min-h-[48px] rounded-xl border-2 text-sm font-bold cursor-pointer ${
                      selectedTier === 'secondary'
                        ? 'border-[#0B1F33] bg-[#0B1F33] text-white'
                        : 'border-[#0B1F33]/20 bg-white text-[#0B1F33]'
                    }`}
                  >
                    Secondary
                  </button>
                </div>

                <Button type="submit" className="w-full" size="lg">
                  <Plus className="h-5 w-5" aria-hidden="true" />
                  <span>Add to Trusted Circle</span>
                </Button>
              </form>
            ) : (
              <div className="flex items-center gap-2 rounded-xl bg-[#F7F7F4] p-3 text-sm font-bold text-[#0B1F33]/80">
                <UserCheck className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span>All available responder accounts are in your circle.</span>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Shield className="h-5 w-5 text-[#D7263D]" aria-hidden="true" />
              <span>Primary Contacts ({primaryLinks.length})</span>
            </CardTitle>
            <CardDescription>
              Alerted immediately when you trigger SOS.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {primaryLinks.length === 0 ? (
              <p className="text-sm text-[#0B1F33]/70">
                No primary contacts yet. Add at least one responder above.
              </p>
            ) : (
              primaryLinks.map((l) => renderLinkRow(l.id, l.contact_id, l.tier))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Shield className="h-5 w-5 text-[#D97706]" aria-hidden="true" />
              <span>Secondary Contacts ({secondaryLinks.length})</span>
            </CardTitle>
            <CardDescription>
              Alerted automatically upon escalation timeout.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {secondaryLinks.length === 0 ? (
              <p className="text-sm text-[#0B1F33]/70">
                No secondary contacts configured.
              </p>
            ) : (
              secondaryLinks.map((l) =>
                renderLinkRow(l.id, l.contact_id, l.tier)
              )
            )}
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
