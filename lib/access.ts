import { timingSafeEqual } from 'node:crypto';
import { NextResponse } from 'next/server';

export function authorize(request: Request, demo = false) {
  const secret = demo ? process.env.DEMO_ADMIN_SECRET : process.env.CRON_SECRET;
  if (demo && process.env.ENABLE_DEMO !== 'true') {
    return NextResponse.json({ error: 'Demo disabled' }, { status: 404 });
  }
  if (!secret || secret.length < 32 ||
      secret === process.env.SUPABASE_SERVICE_ROLE_KEY ||
      secret === process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
      secret === process.env.DEMO_PASSWORD ||
      (demo && secret === process.env.CRON_SECRET)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const expected = Buffer.from('Bearer ' + secret);
  const actual = Buffer.from(request.headers.get('authorization') ?? '');
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
}
