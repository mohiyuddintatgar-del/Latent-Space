import type { Metadata, Viewport } from 'next';
import '@fontsource/atkinson-hyperlegible/400.css';
import '@fontsource/atkinson-hyperlegible/700.css';
import './globals.css';
import { PwaRegistrar } from '@/components/pwa-registrar';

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
    <html lang="en" className="h-full antialiased dark">
      <body className="min-h-full bg-[#0B1020] text-slate-100">
        <PwaRegistrar />
        {children}
      </body>
    </html>
  );
}
