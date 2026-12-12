'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Clock,
  FlaskConical,
  Home,
  LogOut,
  Radio,
  Shield,
  ShieldAlert,
  Users,
} from 'lucide-react';
import { useSafeCircle } from './safecircle-provider';
import { getAuthorizedResponderIncidents } from '@/lib/demo-store';
import { cn } from '@/lib/utils';

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { hydrated, currentUser, db, logout } = useSafeCircle();

  const myActiveAlert =
    currentUser?.role === 'user'
      ? db.alerts.find(
          (a) => a.user_id === currentUser.id && a.status === 'active'
        ) ?? null
      : null;

  const responderActiveCount =
    currentUser?.role === 'responder'
      ? getAuthorizedResponderIncidents(db, currentUser.id).reduce(
          (sum, card) =>
            sum + card.members.filter((m) => m.alert.status === 'active').length,
          0
        )
      : 0;

  const navItems =
    currentUser?.role === 'responder'
      ? [
          {
            href: '/responder',
            label: 'Incidents',
            icon: Radio,
            badge: responderActiveCount > 0 ? responderActiveCount : null,
          },
          {
            href: '/history',
            label: 'History',
            icon: Clock,
            badge: null,
          },
          {
            href: '/demo-setup',
            label: 'Demo Setup',
            icon: FlaskConical,
            badge: null,
          },
        ]
      : [
          {
            href: '/',
            label: 'Home',
            icon: Home,
            badge: null,
          },
          {
            href: '/alert',
            label: 'Active SOS',
            icon: ShieldAlert,
            badge: myActiveAlert ? 1 : null,
          },
          {
            href: '/contacts',
            label: 'Contacts',
            icon: Users,
            badge: null,
          },
          {
            href: '/history',
            label: 'History',
            icon: Clock,
            badge: null,
          },
        ];

  return (
    <div className="min-h-dvh bg-[#F7F7F4] text-[#0B1F33] flex flex-col">
      {/* Top SafeCircle header with permanent Demo Mode label */}
      <header className="sticky top-0 z-30 border-b border-[#0B1F33]/12 bg-[#FAF9F6]/95 backdrop-blur">
        <div className="mx-auto flex max-w-md items-center justify-between gap-2 px-3 py-2.5">
          <div className="flex items-center gap-2 min-w-0">
            <Link
              href={currentUser?.role === 'responder' ? '/responder' : '/'}
              className="flex items-center gap-2 min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B1F33] rounded-lg"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#0B1F33] text-[#FAF9F6]">
                <Shield className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-base font-bold leading-none tracking-tight">
                    SafeCircle
                  </span>
                  <span className="rounded-md bg-[#0B1F33]/10 px-1.5 py-0.5 text-[11px] font-bold text-[#0B1F33] whitespace-nowrap">
                    Demo mode
                  </span>
                </div>
                {hydrated && currentUser ? (
                  <p className="truncate text-xs text-[#0B1F33]/70 mt-0.5">
                    {currentUser.name} ·{' '}
                    {currentUser.role === 'responder' ? 'Responder' : 'User'}
                  </p>
                ) : (
                  <p className="truncate text-xs text-[#0B1F33]/65 mt-0.5">
                    Simulated emergencies only
                  </p>
                )}
              </div>
            </Link>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <Link
              href="/demo-setup"
              className="inline-flex min-h-[48px] items-center justify-center rounded-xl px-2.5 text-xs font-bold text-[#0B1F33] hover:bg-[#0B1F33]/8"
              title="Demo Setup & Reset"
            >
              <FlaskConical className="h-4 w-4 mr-1" aria-hidden="true" />
              <span>Setup</span>
            </Link>
            {hydrated && currentUser ? (
              <button
                type="button"
                onClick={() => {
                  logout();
                  router.push('/login');
                }}
                className="inline-flex min-h-[48px] items-center justify-center rounded-xl border border-[#0B1F33]/20 bg-white px-2.5 text-xs font-bold text-[#0B1F33] hover:bg-[#0B1F33]/5 cursor-pointer"
                aria-label="Sign out or switch account"
              >
                <LogOut className="h-4 w-4 mr-1" aria-hidden="true" />
                <span>Switch</span>
              </button>
            ) : (
              <Link
                href="/login"
                className="inline-flex min-h-[48px] items-center justify-center rounded-xl bg-[#0B1F33] px-3 text-xs font-bold text-white"
              >
                Sign in
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-md flex-1 px-3 pt-4 pb-24">
        {children}
      </main>

      {/* Bottom Navigation (48px+ touch targets, readable at 360px) */}
      {hydrated && currentUser ? (
        <nav
          aria-label="Primary navigation"
          className="fixed bottom-0 inset-x-0 z-30 border-t border-[#0B1F33]/15 bg-[#FAF9F6]/98 backdrop-blur"
        >
          <div className="mx-auto flex max-w-md items-stretch justify-around px-1 py-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive =
                item.href === '/'
                  ? pathname === '/'
                  : pathname.startsWith(item.href);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    'relative flex min-h-[52px] flex-1 flex-col items-center justify-center gap-0.5 rounded-xl px-2 py-1.5 text-xs font-bold transition-colors',
                    isActive
                      ? 'bg-[#0B1F33] text-[#FAF9F6]'
                      : 'text-[#0B1F33]/75 hover:bg-[#0B1F33]/8 hover:text-[#0B1F33]'
                  )}
                >
                  <div className="relative">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                    {item.badge !== null ? (
                      <span className="absolute -top-1.5 -right-2.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#D7263D] px-1 text-[10px] font-bold text-white">
                        {item.badge}
                      </span>
                    ) : null}
                  </div>
                  <span className="truncate">{item.label}</span>
                </Link>
              );
            })}
          </div>
        </nav>
      ) : null}
    </div>
  );
}
