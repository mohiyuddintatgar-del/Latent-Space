import assert from 'node:assert/strict';

const base = new URL(process.argv[2] || 'http://127.0.0.1:3000');
async function check(path, status, method = 'GET') {
  const response = await fetch(new URL(path, base), {
    method, redirect: 'manual', signal: AbortSignal.timeout(15000),
  });
  assert.equal(response.status, status, path + ' returned HTTP ' + response.status);
  console.log(method, path, response.status);
  return response;
}

const health = await (await check('/api/health', 200)).json();
assert.equal(health.healthy, true);
assert.equal(health.checks.schema_exists, true);
assert.equal(health.checks.escalations_function, true);
console.log('Scheduled in pg_cron:', health.checks.pg_cron_scheduled);
await check('/login', 200);
await check('/api/escalations/process', 401, 'POST');
