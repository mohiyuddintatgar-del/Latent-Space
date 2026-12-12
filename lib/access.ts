import { timingSafeEqual } from 'node:crypto';
import { NextResponse } from 'next/server';

export function authorize(request: Request, demo = false) {
  const secret = demo ? process.env.DEMO_ADMIN_SECRET : process.env.CRON_SECRET;
  if (demo && process.env.ENABLE_DEMO !== 'true') {
    return NextResponse.json({ error: 'Demo disabled' }, { status: 404 });
  }
  const expected = Buffer.from('Bearer ' + secret);
  const actual = Buffer.from(request.headers.get('authorization') ?? '');
  if (!secret || secret.length < 32 || actual.length !== expected.length ||
      !timingSafeEqual(actual, expected)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
}
