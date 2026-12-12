// Bottom Navigation Component
'use client';

import React from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { Home, ShieldAlert, Users, History, Settings } from 'lucide-react';

export function BottomNav({ role = 'user' }: { role?: 'user' | 'responder' }) {
  const router = useRouter();
  const pathname = usePathname();

  if (pathname === '/login' || pathname === '/demo' || pathname === '/demo-setup') {
    return null;
  }

  const userNav = [
    { label: 'Home', href: '/app', icon: Home },
    { label: 'Contacts', href: '/contacts', icon: Users },
    { label: 'History', href: '/history', icon: History },
  ];

  const responderNav = [
    { label: 'Dashboard', href: '/responder', icon: ShieldAlert },
    { label: 'History', href: '/history', icon: History },
  ];

  const navItems = role === 'responder' ? responderNav : userNav;

  return (
    <nav aria-label="Main Navigation" className="fixed bottom-0 left-0 right-0 z-40 bg-white/90 dark:bg-[#0B1F33]/90 backdrop-blur-md border-t border-slate-200 dark:border-white/10 px-6 py-2.5 max-w-md mx-auto flex items-center justify-around shadow-lg">
      {navItems.map((item) => {
        const Icon = item.icon;
        const active = pathname === item.href;

        return (
          <button
            key={item.href}
            onClick={() => router.push(item.href)}
            className={`flex flex-col items-center gap-1 py-1 px-3 rounded-xl transition-colors min-w-[48px] min-h-[48px] justify-center ${
              active
                ? 'text-[#2563EB] dark:text-blue-400 font-bold'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white'
            }`}
          >
            <Icon className="w-5 h-5" />
            <span className="text-[11px]">{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
