// POST /api/demo-setup
// Creates demo accounts and seed data
// Safe to run multiple times (idempotent)

import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/admin';

interface DemoUser {
  email: string;
  password: string;
  name: string;
  role: 'user' | 'responder';
  lat: number;
  lng: number;
}

const DEMO_USERS: DemoUser[] = [
  // Users
  { email: 'asha@demo.local', password: 'demo1234', name: 'Asha', role: 'user', lat: 15.3647, lng: 75.1240 },
  { email: 'ravi@demo.local', password: 'demo1234', name: 'Ravi', role: 'user', lat: 15.36520, lng: 75.12450 }, // ~60m from Asha
  { email: 'neha@demo.local', password: 'demo1234', name: 'Neha', role: 'user', lat: 15.3827, lng: 75.1240 }, // ~2km from Asha

  // Responders
  { email: 'priya@demo.local', password: 'demo1234', name: 'Priya', role: 'responder', lat: 15.3647, lng: 75.1240 },
  { email: 'kiran@demo.local', password: 'demo1234', name: 'Kiran', role: 'responder', lat: 15.3647, lng: 75.1240 },
  { email: 'meera@demo.local', password: 'demo1234', name: 'Meera', role: 'responder', lat: 15.3647, lng: 75.1240 },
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

export async function POST() {
  try {
    const accounts: Array<{ email: string; id: string; name: string; role: string }> = [];
    const userMap = new Map<string, string>(); // email -> user_id

    // Create or get users
    for (const user of DEMO_USERS) {
      // Check if user exists
      const { data: existingUsers } = await supabaseAdmin.auth.admin.listUsers();
      const existing = existingUsers?.users.find(u => u.email === user.email);

      let userId: string;

      if (existing) {
        userId = existing.id;
        console.log(`User ${user.email} already exists: ${userId}`);
      } else {
        // Create new user
        const { data: newUser, error: createError } = await supabaseAdmin.auth.admin.createUser({
          email: user.email,
          password: user.password,
          email_confirm: true,
          user_metadata: {
            name: user.name,
            role: user.role,
          },
        });

        if (createError || !newUser.user) {
          throw new Error(`Failed to create user ${user.email}: ${createError?.message}`);
        }

        userId = newUser.user.id;
        console.log(`Created user ${user.email}: ${userId}`);
      }

      userMap.set(user.email, userId);

      // Upsert profile
      const { error: profileError } = await supabaseAdmin
        .from('profiles')
        .upsert({
          id: userId,
          name: user.name,
          role: user.role,
          battery_pct: 100,
          location_mode: 'simulated',
        }, { onConflict: 'id' });

      if (profileError) {
        throw new Error(`Failed to upsert profile for ${user.email}: ${profileError.message}`);
      }

      accounts.push({
        email: user.email,
        id: userId,
        name: user.name,
        role: user.role,
      });
    }

    // Setup trusted contacts (delete and recreate for idempotency)
    for (const contact of TRUSTED_CONTACTS) {
      const userId = userMap.get(contact.userEmail);
      const responderId = userMap.get(contact.responderEmail);

      if (!userId || !responderId) {
        console.warn(`Skipping contact: ${contact.userEmail} -> ${contact.responderEmail}`);
        continue;
      }

      // Delete existing contact if any
      await supabaseAdmin
        .from('trusted_contacts')
        .delete()
        .match({ user_id: userId, responder_id: responderId });

      // Insert new contact
      const { error: contactError } = await supabaseAdmin
        .from('trusted_contacts')
        .insert({
          user_id: userId,
          responder_id: responderId,
          tier: contact.tier,
        });

      if (contactError) {
        console.warn(`Failed to create contact ${contact.userEmail} -> ${contact.responderEmail}: ${contactError.message}`);
      }
    }

    // Insert or update default global settings
    const { data: existingSettings } = await supabaseAdmin
      .from('settings')
      .select('id')
      .is('user_id', null)
      .single();

    if (existingSettings) {
      // Update existing
      await supabaseAdmin
        .from('settings')
        .update({
          escalation_window_seconds: 30,
          incident_radius_m: 150,
          incident_window_seconds: 300,
        })
        .eq('id', existingSettings.id);
    } else {
      // Insert new
      await supabaseAdmin
        .from('settings')
        .insert({
          user_id: null,
          escalation_window_seconds: 30,
          incident_radius_m: 150,
          incident_window_seconds: 300,
        });
    }

    return NextResponse.json({
      success: true,
      accounts,
      message: 'Demo setup complete. Use password "demo1234" for all accounts.',
    });
  } catch (error) {
    console.error('Demo setup error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Setup failed' },
      { status: 500 }
    );
  }
}
