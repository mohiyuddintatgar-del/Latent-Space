import assert from 'node:assert/strict';
import { POST as setup } from '../app/api/demo-setup/route';
import { POST as reset } from '../app/api/demo-reset/route';
import { POST as processAlerts } from '../app/api/escalations/process/route';
import { GET as health } from '../app/api/health/route';

async function test() {
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  delete process.env.CRON_SECRET;
  process.env.ENABLE_DEMO = 'false';
  const request = (token = '') => new Request('http://localhost', {
    method: 'POST', headers: { Authorization: 'Bearer ' + token },
  });
  for (const handler of [setup, reset]) assert.equal((await handler(request())).status, 404);
  assert.equal((await processAlerts(request())).status, 401);
  assert.equal((await health()).status, 503);
  process.env.ENABLE_DEMO = 'true';
  process.env.DEMO_ADMIN_SECRET = 'x'.repeat(32);
  process.env.CRON_SECRET = 'y'.repeat(32);
  for (const handler of [setup, reset]) {
    assert.equal((await handler(request())).status, 401);
    assert.equal((await handler(request(process.env.CRON_SECRET))).status, 401);
  }
  assert.equal((await processAlerts(request(process.env.DEMO_ADMIN_SECRET))).status, 401);
  assert.equal((await processAlerts(request(process.env.CRON_SECRET))).status, 500);
  const demo = process.env.DEMO_ADMIN_SECRET;
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = demo;
  assert.equal((await reset(request(demo))).status, 401);
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'public-test-key';
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://mock.invalid';
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service-key';
  process.env.DEMO_PASSWORD = 'test-password-only';
  const originalFetch = globalThis.fetch;
  const users: string[] = [];
  let profiles = 0;
  let contacts = 0;
  globalThis.fetch = async (input, init) => {
    const req = new Request(input, init);
    const url = new URL(req.url);
    assert.equal(url.origin, 'https://mock.invalid');
    assert.equal(req.method, 'POST');
    switch (url.pathname) {
      case '/rest/v1/rpc/backend_health':
        return Response.json({ schema_exists: true, escalations_function: true, pg_cron_scheduled: true });
      case '/rest/v1/rpc/reset_demo':
        return Response.json({ success: true });
      case '/rest/v1/rpc/process_escalations':
        return Response.json({ escalated_count: 0 });
      case '/auth/v1/admin/users': {
        const user = await req.json();
        assert.equal(user.app_metadata.safecircle_demo, true);
        users.push(user.email);
        return Response.json({ id: String(users.length), email: user.email });
      }
      case '/rest/v1/profiles':
        profiles++;
        return new Response(null, { status: 201 });
      case '/rest/v1/trusted_contacts':
        contacts = (await req.json()).length;
        return new Response(null, { status: 201 });
      default:
        throw new Error('Unexpected Supabase path ' + url.pathname);
    }
  };
  try {
    assert.equal((await health()).status, 200);
    assert.equal((await processAlerts(request(process.env.CRON_SECRET))).status, 200);
    assert.equal((await reset(request(demo))).status, 200);
    const response = await setup(request(demo));
    assert.equal(response.status, 200);
    assert.equal(new Set(users).size, 6);
    assert.equal(profiles, 6);
    assert.equal(contacts, 7);
    assert.equal((await response.text()).includes(process.env.DEMO_PASSWORD), false);
  } finally {
    globalThis.fetch = originalFetch;
  }
  console.log('API authorization, unavailable database and mocked Supabase success cases passed');
}
void test();
