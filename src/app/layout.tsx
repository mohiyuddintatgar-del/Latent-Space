import type { Metadata, Viewport } from 'next';
import '@fontsource/atkinson-hyperlegible/400.css';
import '@fontsource/atkinson-hyperlegible/700.css';
import './globals.css';
import { SafeCircleProvider } from '@/components/safecircle-provider';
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
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full bg-[#F7F7F4] text-[#0B1F33]">
        <PwaRegistrar />
        <SafeCircleProvider>{children}</SafeCircleProvider>
      </body>
    </html>
  );
}
