// GET /api/health
// Reports schema and pg_cron status

import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/admin';

export async function GET() {
  try {
    const checks: Record<string, boolean | string> = {
      timestamp: new Date().toISOString(),
    };

    // Check if profiles table exists
    const { error: profilesError } = await supabaseAdmin
      .from('profiles')
      .select('id')
      .limit(1);

    checks.schema_exists = !profilesError;
    if (profilesError) {
      checks.schema_error = profilesError.message;
    }

    // Check if process_escalations function exists
    try {
      const { error: rpcError } = await supabaseAdmin.rpc('process_escalations');
      checks.escalations_function = !rpcError || rpcError.message.includes('no rows');
    } catch (err) {
      checks.escalations_function = false;
      checks.escalations_error = err instanceof Error ? err.message : 'Unknown error';
    }

    // Check pg_cron (query the cron.job table)
    try {
      const { data: cronData, error: cronError } = await supabaseAdmin
        .rpc('sql', { query: 'SELECT * FROM cron.job WHERE jobname = \'process-escalations\' LIMIT 1' } as any);

      checks.pg_cron_available = !cronError;
      if (cronData) {
        checks.pg_cron_scheduled = true;
      }
    } catch (err) {
      // pg_cron might not be available
      checks.pg_cron_available = false;
      checks.pg_cron_note = 'Extension not enabled or not accessible';
    }

    const allHealthy = checks.schema_exists && checks.escalations_function;

    return NextResponse.json({
      healthy: allHealthy,
      checks,
    }, {
      status: allHealthy ? 200 : 503,
    });
  } catch (error) {
    console.error('Health check error:', error);
    return NextResponse.json(
      {
        healthy: false,
        error: error instanceof Error ? error.message : 'Health check failed'
      },
      { status: 503 }
    );
  }
}
