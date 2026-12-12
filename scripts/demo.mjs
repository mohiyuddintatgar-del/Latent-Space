const { DEMO_ADMIN_SECRET, ENABLE_DEMO, PORT = '3000' } = process.env;
if (ENABLE_DEMO !== 'true' || !DEMO_ADMIN_SECRET) throw new Error('Demo access disabled');
if (!/^\d{1,5}$/.test(PORT) || Number(PORT) < 1 || Number(PORT) > 65535) {
  throw new Error('Invalid local server port');
}
const action = process.argv[2] === 'reset' ? 'reset' : 'setup';
const response = await fetch('http://127.0.0.1:' + PORT + '/api/demo-' + action, {
  method: 'POST',
  redirect: 'error',
  headers: { Authorization: 'Bearer ' + DEMO_ADMIN_SECRET },
});
if (!response.ok) throw new Error('Demo operation failed: ' + response.status);
console.log('Demo ' + action + ' complete');
