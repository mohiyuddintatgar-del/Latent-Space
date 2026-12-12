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
  console.log('API authorization and unavailable database responses passed');
}
void test();
