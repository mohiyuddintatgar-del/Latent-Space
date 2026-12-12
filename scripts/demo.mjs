const { DEMO_ADMIN_SECRET, ENABLE_DEMO } = process.env;
if (ENABLE_DEMO !== 'true' || !DEMO_ADMIN_SECRET) throw new Error('Demo access disabled');
const action = process.argv[2] === 'reset' ? 'reset' : 'setup';
const response = await fetch('http://localhost:3000/api/demo-' + action, {
  method: 'POST',
  redirect: 'error',
  headers: { Authorization: 'Bearer ' + DEMO_ADMIN_SECRET },
});
if (!response.ok) throw new Error('Demo operation failed: ' + response.status);
console.log('Demo ' + action + ' complete');
