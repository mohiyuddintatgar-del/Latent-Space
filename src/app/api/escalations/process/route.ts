// POST /api/escalations/process
// Triggers escalation processing
// Can be called by external cron or as backup to pg_cron

import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/admin';

export async function POST() {
  try {
    const { data, error } = await supabaseAdmin.rpc('process_escalations');

    if (error) {
      throw error;
    }

    return NextResponse.json({
      success: true,
      escalated_count: data?.escalated_count || 0,
    });
  } catch (error) {
    console.error('Process escalations error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Processing failed' },
      { status: 500 }
    );
  }
}
