import { NextResponse } from 'next/server';
import { authorize } from '@/lib/access';
import { admin } from '@/lib/supabase/admin';

export async function POST(request: Request) {
  const denied = authorize(request);
  if (denied) return denied;
  try {
    const { data, error } = await admin().rpc('process_escalations');
    if (error) throw error;
    return NextResponse.json({ success: true, data });
  } catch {
    return NextResponse.json({ error: 'Operation failed' }, { status: 500 });
  }
}
