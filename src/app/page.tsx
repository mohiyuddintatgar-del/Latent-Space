// Root redirect (/page.tsx)
'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { getSessionUserId, getCurrentProfile } from '@/lib/api';

export default function RootPage() {
  const router = useRouter();

  useEffect(() => {
    async function check() {
      const userId = getSessionUserId();
      if (!userId) {
        router.push('/login');
        return;
      }
      const profile = await getCurrentProfile();
      if (!profile) {
        router.push('/login');
        return;
      }
      if (profile.role === 'responder') {
        router.push('/responder');
      } else {
        router.push('/app');
      }
    }
    check();
  }, [router]);

  return (
    <div className="min-h-screen bg-[#0B1020] text-white flex items-center justify-center">
      <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-500" />
    </div>
  );
}
