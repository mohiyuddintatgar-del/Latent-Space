import assert from 'node:assert/strict';
import { createClient } from '@supabase/supabase-js';
import type { Database } from '../lib/types';

async function signIn(name: string) {
  const db = createClient<Database>(process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } });
  const { data, error } = await db.auth.signInWithPassword({
    email: name + '@demo.local', password: process.env.DEMO_PASSWORD!,
  });
  if (error) throw error;
  assert.equal(data.user.app_metadata.safecircle_demo, true);
  return db;
}

async function verify() {
  assert(process.env.ENABLE_DEMO === 'true' && process.env.DEMO_PASSWORD, 'Demo disabled');
  const asha = await signIn('asha');
  const priya = await signIn('priya');
  const meera = await signIn('meera');
  const input = { p_lat: 15.3647, p_lng: 75.124, p_battery_pct: 80 };
  const { data: alert } = await asha.rpc('create_alert', input).throwOnError();
  assert(!alert.existing, 'Resolve the existing demo alert first');
  const args = { p_alert_id: alert.alert_id };
  try {
    const again = await asha.rpc('create_alert', input).throwOnError();
    assert.equal(again.data.alert_id, alert.alert_id);
    const locations = async (db: typeof asha) => (await db.from('location_updates')
      .select('id').eq('alert_id', alert.alert_id).throwOnError()).data;
    assert.equal((await locations(priya)).length, 1);
    assert.equal((await locations(meera)).length, 0);
    await priya.rpc('set_responder_status', { ...args, p_status: 'acknowledged' }).throwOnError();
    await asha.rpc('stop_sharing', args).throwOnError();
    assert.equal((await locations(priya)).length, 0);
    const view = await priya.rpc('get_incident_view', { p_incident_id: alert.incident_id }).throwOnError();
    assert.equal(view.data.alerts.find(a => a.alert_id === alert.alert_id)?.latest_lat, null);
  } finally {
    await asha.rpc('resolve_alert', args).throwOnError();
  }
  console.log('Demo authentication, alert, responder and sharing checks passed');
}

verify().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
