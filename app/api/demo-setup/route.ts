// POST /api/demo-setup
// Creates demo accounts and seed data
// Safe to run multiple times (idempotent)

import { NextResponse } from 'next/server';
import { authorize } from '@/lib/access';
import { admin } from '@/lib/supabase/admin';

interface DemoUser {
  email: string;
  name: string;
  role: 'user' | 'responder';
}

const DEMO_USERS: DemoUser[] = [
  // Users
  { email: 'asha@demo.local', name: 'Asha', role: 'user' },
  { email: 'ravi@demo.local', name: 'Ravi', role: 'user' },
  { email: 'neha@demo.local', name: 'Neha', role: 'user' },

  // Responders
  { email: 'priya@demo.local', name: 'Priya', role: 'responder' },
  { email: 'kiran@demo.local', name: 'Kiran', role: 'responder' },
  { email: 'meera@demo.local', name: 'Meera', role: 'responder' },
];

interface TrustedContactSetup {
  userEmail: string;
  responderEmail: string;
  tier: 'primary' | 'secondary';
}

const TRUSTED_CONTACTS: TrustedContactSetup[] = [
  // Asha: primary Priya, secondary Meera
  { userEmail: 'asha@demo.local', responderEmail: 'priya@demo.local', tier: 'primary' },
  { userEmail: 'asha@demo.local', responderEmail: 'meera@demo.local', tier: 'secondary' },

  // Ravi: primary Priya and Kiran, secondary Meera
  { userEmail: 'ravi@demo.local', responderEmail: 'priya@demo.local', tier: 'primary' },
  { userEmail: 'ravi@demo.local', responderEmail: 'kiran@demo.local', tier: 'primary' },
  { userEmail: 'ravi@demo.local', responderEmail: 'meera@demo.local', tier: 'secondary' },

  // Neha: primary Kiran, secondary Meera
  { userEmail: 'neha@demo.local', responderEmail: 'kiran@demo.local', tier: 'primary' },
  { userEmail: 'neha@demo.local', responderEmail: 'meera@demo.local', tier: 'secondary' },
];

export async function POST(request: Request) {
  const denied = authorize(request, true);
  if (denied) return denied;
  const password = process.env.DEMO_PASSWORD;
  if (!password || password.length < 16) {
    return NextResponse.json({ error: 'Configure a demo password' }, { status: 503 });
  }
  try {
    const db = admin();
    const accounts = [];
    const ids = new Map<string, string>();
    for (const user of DEMO_USERS) {
      const { data, error } = await db.auth.admin.createUser({
        email: user.email, password, email_confirm: true,
        app_metadata: { safecircle_demo: true },
        user_metadata: { name: user.name },
      });
      let id = data.user?.id;
      if (error) {
        if (error.code !== 'email_exists' && error.code !== 'user_already_exists') throw error;
        for (let page = 1; ; page++) {
          const result = await db.auth.admin.listUsers({ page, perPage: 100 });
          if (result.error) throw result.error;
          const existing = result.data.users.find(u => u.email === user.email);
          if (existing) {
            if (existing.app_metadata.safecircle_demo !== true) {
              return NextResponse.json({ error: 'Existing non-demo account' }, { status: 409 });
            }
            id = existing.id;
            break;
          }
          if (!result.data.nextPage) throw error;
        }
      }
      if (!id) throw new Error('No account ID');
      const { email, name, role } = user;
      await db.from('profiles').upsert({
        id, name, role, battery_pct: 100, location_mode: 'simulated',
      }).throwOnError();
      ids.set(email, id);
      accounts.push({ id, email, name, role });
    }
    await db.from('trusted_contacts').upsert(TRUSTED_CONTACTS.map(c => ({
      user_id: ids.get(c.userEmail)!,
      responder_id: ids.get(c.responderEmail)!,
      tier: c.tier,
    })), { onConflict: 'user_id,responder_id' }).throwOnError();
    return NextResponse.json({ success: true, accounts });
  } catch {
    return NextResponse.json({ error: 'Demo setup failed' }, { status: 500 });
  }
}
