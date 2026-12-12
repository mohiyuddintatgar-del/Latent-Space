// POST /api/demo-reset
// Wipes all alerts, incidents, and related data, then restores demo state
// Service role only, never callable by ordinary clients

import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/admin';

export async function POST(request: Request) {
  try {
    // Verify service role key in header (basic protection)
    const authHeader = request.headers.get('authorization');
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!authHeader || !serviceRoleKey || !authHeader.includes(serviceRoleKey)) {
      return NextResponse.json(
        { error: 'Unauthorized: service role required' },
        { status: 403 }
      );
    }

    // Call reset function to wipe all alert/incident data
    const { error: resetError } = await supabaseAdmin.rpc('reset_demo');

    if (resetError) {
      throw resetError;
    }

    // Restore trusted contacts and settings by calling demo-setup logic
    // Get user IDs
    const { data: users } = await supabaseAdmin.auth.admin.listUsers();
    const userMap = new Map<string, string>();

    users?.users.forEach(u => {
      userMap.set(u.email || '', u.id);
    });

    // Restore contacts (Asha: primary Priya, secondary Meera; Ravi: primary Priya+Kiran, secondary Meera; Neha: primary Kiran, secondary Meera)
    const contacts = [
      { user: 'asha@demo.local', responder: 'priya@demo.local', tier: 'primary' as const },
      { user: 'asha@demo.local', responder: 'meera@demo.local', tier: 'secondary' as const },
      { user: 'ravi@demo.local', responder: 'priya@demo.local', tier: 'primary' as const },
      { user: 'ravi@demo.local', responder: 'kiran@demo.local', tier: 'primary' as const },
      { user: 'ravi@demo.local', responder: 'meera@demo.local', tier: 'secondary' as const },
      { user: 'neha@demo.local', responder: 'kiran@demo.local', tier: 'primary' as const },
      { user: 'neha@demo.local', responder: 'meera@demo.local', tier: 'secondary' as const },
    ];

    for (const contact of contacts) {
      const userId = userMap.get(contact.user);
      const responderId = userMap.get(contact.responder);

      if (userId && responderId) {
        // Delete existing
        await supabaseAdmin
          .from('trusted_contacts')
          .delete()
          .match({ user_id: userId, responder_id: responderId });

        // Insert fresh
        await supabaseAdmin
          .from('trusted_contacts')
          .insert({
            user_id: userId,
            responder_id: responderId,
            tier: contact.tier,
          });
      }
    }

    // Restore global settings
    const { data: existingSettings } = await supabaseAdmin
      .from('settings')
      .select('id')
      .is('user_id', null)
      .single();

    if (existingSettings) {
      await supabaseAdmin
        .from('settings')
        .update({
          escalation_window_seconds: 30,
          incident_radius_m: 150,
          incident_window_seconds: 300,
        })
        .eq('id', existingSettings.id);
    } else {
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
      message: 'Demo reset complete. All alerts cleared, contacts and settings restored.',
    });
  } catch (error) {
    console.error('Demo reset error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Reset failed' },
      { status: 500 }
    );
  }
}
