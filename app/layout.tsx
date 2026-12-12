import type { Metadata, Viewport } from 'next';
import '@fontsource/atkinson-hyperlegible/400.css';
import '@fontsource/atkinson-hyperlegible/700.css';
import './globals.css';
import { PwaRegistrar } from '@/components/pwa-registrar';
import { SimulationBadge } from '@/components/simulation-badge';

export const metadata: Metadata = {
  title: 'SafeCircle — Emergency SOS & Circle Coordination',
  description:
    'Simulated personal emergency SOS and trusted responder coordination prototype.',
  manifest: '/manifest.json',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'SafeCircle',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#0B1F33',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full bg-[#F7F7F4] dark:bg-[#0B1020] text-[#0B1F33] dark:text-slate-100 pb-20">
        <header aria-label="Demo mode banner" className="bg-amber-500/10 dark:bg-amber-500/20 border-b border-amber-500/30 px-4 py-1.5 flex items-center justify-between text-xs text-amber-800 dark:text-amber-300 font-semibold">
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
            SafeCircle Prototype
          </span>
          <SimulationBadge />
        </header>
        <PwaRegistrar />
        {children}
      </body>
    </html>
  );
}
