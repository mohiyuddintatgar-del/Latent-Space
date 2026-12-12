'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  ArrowRight,
  FlaskConical,
  Lock,
  Radio,
  Shield,
  User,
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
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { DEMO_PASSWORD } from '@/lib/demo-seed';
import { Profile } from '@/lib/types';

export default function LoginPage() {
  const router = useRouter();
  const { db, loginWithEmail, loginQuickAccount } = useSafeCircle();
  const [email, setEmail] = useState('asha@safecircle.demo');
  const [password, setPassword] = useState(DEMO_PASSWORD);
  const [error, setError] = useState<string | null>(null);

  const users = db.profiles.filter((p) => p.role === 'user');
  const responders = db.profiles.filter((p) => p.role === 'responder');

  const routeAfterSignIn = (profile: Profile) => {
    router.push(profile.role === 'responder' ? '/responder' : '/');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const res = loginWithEmail(email, password);
    if (!res.ok) {
      setError(res.error ?? 'Could not sign in.');
      return;
    }
    const found = db.profiles.find(
      (p) => p.email.toLowerCase() === email.trim().toLowerCase()
    );
    if (found) routeAfterSignIn(found);
  };

  const handleQuickTap = (profile: Profile) => {
    loginQuickAccount(profile.id);
    routeAfterSignIn(profile);
  };

  const contactSummaryForUser = (userId: string) => {
    const links = db.trusted_contacts.filter((tc) => tc.user_id === userId);
    const primary = links
      .filter((l) => l.tier === 'primary')
      .map((l) => db.profiles.find((p) => p.id === l.contact_id)?.name)
      .filter(Boolean);
    const secondary = links
      .filter((l) => l.tier === 'secondary')
      .map((l) => db.profiles.find((p) => p.id === l.contact_id)?.name)
      .filter(Boolean);
    return `1° ${primary.join(', ') || 'None'} · 2° ${secondary.join(', ') || 'None'}`;
  };

  return (
    <AppShell>
      <div className="space-y-4">
        <div className="rounded-2xl border border-[#0B1F33]/15 bg-white p-4">
          <div className="flex items-start gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#0B1F33] text-white">
              <Shield className="h-6 w-6" aria-hidden="true" />
            </span>
            <div>
              <h1 className="text-xl font-bold text-[#0B1F33]">
                Sign in to SafeCircle
              </h1>
              <p className="text-sm text-[#0B1F33]/75 mt-1">
                Sessions are saved per browser tab (<code>sessionStorage</code>),
                so you can open two tabs as different people and test live
                coordination.
              </p>
            </div>
          </div>
        </div>

        {/* One-Tap Demo Accounts */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <User className="h-5 w-5" aria-hidden="true" />
              <span>One-tap demo · Users</span>
            </CardTitle>
            <CardDescription>
              Tap to sign in this tab immediately (simulated SOS senders).
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {users.map((u) => (
              <button
                key={u.id}
                type="button"
                onClick={() => handleQuickTap(u)}
                className="flex w-full min-h-[56px] items-center justify-between gap-3 rounded-xl border-2 border-[#0B1F33]/15 bg-[#FAF9F6] px-3.5 py-2.5 text-left transition-colors hover:border-[#0B1F33] hover:bg-white cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-base font-bold text-[#0B1F33]">
                      {u.name}
                    </span>
                    <Badge variant="neutral">User</Badge>
                  </div>
                  <p className="truncate text-xs text-[#0B1F33]/75 mt-0.5">
                    {u.phoneLabel}
                  </p>
                  <p className="truncate text-xs font-bold text-[#0B1F33]/80 mt-0.5">
                    {contactSummaryForUser(u.id)}
                  </p>
                </div>
                <ArrowRight
                  className="h-5 w-5 shrink-0 text-[#0B1F33]"
                  aria-hidden="true"
                />
              </button>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Radio className="h-5 w-5" aria-hidden="true" />
              <span>One-tap demo · Responders</span>
            </CardTitle>
            <CardDescription>
              Tap to open the Responder Incident Dashboard in this tab.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {responders.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => handleQuickTap(r)}
                className="flex w-full min-h-[56px] items-center justify-between gap-3 rounded-xl border-2 border-[#0B1F33]/15 bg-[#FAF9F6] px-3.5 py-2.5 text-left transition-colors hover:border-[#0B1F33] hover:bg-white cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-base font-bold text-[#0B1F33]">
                      {r.name}
                    </span>
                    <Badge variant="amber">Responder</Badge>
                  </div>
                  <p className="truncate text-xs text-[#0B1F33]/75 mt-0.5">
                    {r.phoneLabel}
                  </p>
                </div>
                <ArrowRight
                  className="h-5 w-5 shrink-0 text-[#0B1F33]"
                  aria-hidden="true"
                />
              </button>
            ))}
          </CardContent>
        </Card>

        {/* Email & Password Form */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Lock className="h-5 w-5" aria-hidden="true" />
              <span>Email &amp; password sign in</span>
            </CardTitle>
            <CardDescription>
              All demo accounts use password <code>{DEMO_PASSWORD}</code>.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="login-email">Email</Label>
                <Input
                  id="login-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="login-password">Password</Label>
                <Input
                  id="login-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  required
                />
              </div>
              {error ? (
                <div
                  role="alert"
                  className="flex items-center gap-2 rounded-xl border border-[#D7263D]/35 bg-[#D7263D]/10 px-3 py-2 text-sm font-bold text-[#B81D31]"
                >
                  <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{error}</span>
                </div>
              ) : null}
              <Button type="submit" className="w-full" size="lg">
                Sign in with email
              </Button>
            </form>
          </CardContent>
        </Card>

        <div className="flex justify-center">
          <Link
            href="/demo-setup"
            className="inline-flex min-h-[48px] items-center gap-2 rounded-xl px-4 text-sm font-bold text-[#0B1F33] underline underline-offset-4"
          >
            <FlaskConical className="h-4 w-4" aria-hidden="true" />
            <span>View Demo Setup &amp; Reset Data</span>
          </Link>
        </div>
      </div>
    </AppShell>
  );
}
