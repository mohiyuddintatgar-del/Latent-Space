import { NextResponse } from 'next/server';
import { admin } from '@/lib/supabase/admin';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const { data, error } = await admin().rpc('backend_health');
    if (!error && data?.schema_exists && data.escalations_function) {
      return NextResponse.json({ healthy: true, checks: data });
    }
  } catch {
    // Configuration errors should not expose server details.
  }
  return NextResponse.json({ healthy: false }, { status: 503 });
}
