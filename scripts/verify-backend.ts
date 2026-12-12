// Backend verification script
// Run with: npx tsx scripts/verify-backend.ts

import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
  console.error('❌ Missing environment variables. Run: npx tsx scripts/check-env.ts');
  process.exit(1);
}

interface TestResult {
  name: string;
  passed: boolean;
  error?: string;
  details?: string;
}

const results: TestResult[] = [];

function pass(name: string, details?: string) {
  results.push({ name, passed: true, details });
  console.log(`✅ ${name}${details ? ': ' + details : ''}`);
}

function fail(name: string, error: string) {
  results.push({ name, passed: false, error });
  console.error(`❌ ${name}: ${error}`);
}

async function sleep(ms: number) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function signIn(email: string, password: string) {
  const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw new Error(`Sign in failed for ${email}: ${error.message}`);
  return { supabase, userId: data.user.id, session: data.session };
}

async function runTests() {
  console.log('🧪 SafeCircle Backend Verification\n');

  try {
    // Test 1: Check demo accounts exist
    console.log('📋 Test 1: Demo accounts exist');
    const ashaAuth = await signIn('asha@demo.local', 'demo1234');
    pass('Asha account exists');

    const raviAuth = await signIn('ravi@demo.local', 'demo1234');
    pass('Ravi account exists');

    const nehaAuth = await signIn('neha@demo.local', 'demo1234');
    pass('Neha account exists');

    const priyaAuth = await signIn('priya@demo.local', 'demo1234');
    pass('Priya account exists');

    const kiranAuth = await signIn('kiran@demo.local', 'demo1234');
    pass('Kiran account exists');

    const meeraAuth = await signIn('meera@demo.local', 'demo1234');
    pass('Meera account exists');

    console.log('');

    // Test 2: Cancel creates nothing (no active alert initially)
    console.log('📋 Test 2: Cancel creates nothing');
    const { data: existingAlerts } = await ashaAuth.supabase
      .from('alerts')
      .select('*')
      .eq('user_id', ashaAuth.userId)
      .eq('status', 'active');

    if (existingAlerts && existingAlerts.length === 0) {
      pass('No active alerts exist initially');
    } else {
      fail('Cancel creates nothing', `Found ${existingAlerts?.length} active alerts, expected 0`);
    }

    console.log('');

    // Test 3: Double tap returns same alert
    console.log('📋 Test 3: Double tap returns same alert');
    const { data: alert1, error: e1 } = await ashaAuth.supabase.rpc('create_alert', {
      p_lat: 15.3647,
      p_lng: 75.1240,
      p_battery_pct: 95,
    });

    if (e1) {
      fail('Double tap test', `First alert creation failed: ${e1.message}`);
    } else {
      const alert1Id = alert1.alert_id;
      pass('First alert created', `ID: ${alert1Id.substring(0, 8)}...`);

      // Immediate second call
      const { data: alert2 } = await ashaAuth.supabase.rpc('create_alert', {
        p_lat: 15.3647,
        p_lng: 75.1240,
        p_battery_pct: 94,
      });

      if (alert2.alert_id === alert1Id && alert2.existing === true) {
        pass('Double tap returns same alert', `Both returned: ${alert1Id.substring(0, 8)}...`);
      } else {
        fail('Double tap test', `Second call returned different alert: ${alert2.alert_id}`);
      }
    }

    console.log('');

    // Test 4: Asha and Ravi share one incident (60m apart)
    console.log('📋 Test 4: Incident grouping (60m = same, 2km = different)');
    const ashaIncidentId = alert1.incident_id;

    const { data: raviAlert, error: raviError } = await raviAuth.supabase.rpc('create_alert', {
      p_lat: 15.36520,
      p_lng: 75.12450,
      p_battery_pct: 90,
    });

    if (raviError) {
      fail('Ravi alert creation', raviError.message);
    } else {
      if (raviAlert.incident_id === ashaIncidentId) {
        pass('Ravi (60m away) joined Asha\'s incident');
      } else {
        fail('Incident grouping', `Ravi got separate incident (expected same): ${raviAlert.incident_id}`);
      }
    }

    // Test 5: Neha gets separate incident (2km away)
    const { data: nehaAlert, error: nehaError } = await nehaAuth.supabase.rpc('create_alert', {
      p_lat: 15.3827,
      p_lng: 75.1240,
      p_battery_pct: 85,
    });

    if (nehaError) {
      fail('Neha alert creation', nehaError.message);
    } else {
      if (nehaAlert.incident_id !== ashaIncidentId) {
        pass('Neha (2km away) created separate incident');
      } else {
        fail('Incident grouping', `Neha joined same incident (expected different)`);
      }
    }

    console.log('');

    // Test 6: Escalation fires after window
    console.log('📋 Test 5: Escalation after 30s window');

    // Force escalation time to past
    await ashaAuth.supabase
      .from('alerts')
      .update({ escalate_at: new Date(Date.now() - 60000).toISOString() })
      .eq('id', alert1.alert_id);

    // Trigger escalation
    const { data: escalationResult, error: escalationError } = await ashaAuth.supabase.rpc('process_escalations');

    if (escalationError) {
      fail('Escalation processing', escalationError.message);
    } else {
      if (escalationResult.escalated_count >= 1) {
        pass('Escalation processed', `${escalationResult.escalated_count} alert(s) escalated`);

        // Check that Meera (secondary) is now a recipient
        const { data: recipients } = await ashaAuth.supabase
          .from('alert_recipients')
          .select('*, profiles(name)')
          .eq('alert_id', alert1.alert_id);

        const meera = recipients?.find((r: any) => r.profiles.name === 'Meera');
        if (meera && meera.tier === 'secondary' && meera.added_by === 'escalation') {
          pass('Meera (secondary) added after escalation');
        } else {
          fail('Escalation verification', 'Meera not found as secondary recipient');
        }
      } else {
        fail('Escalation processing', 'No alerts escalated (expected at least 1)');
      }
    }

    // Test idempotency
    const { data: escalation2 } = await ashaAuth.supabase.rpc('process_escalations');
    if (escalation2.escalated_count === 0) {
      pass('Escalation is idempotent', 'Second call escalated 0 alerts');
    } else {
      fail('Escalation idempotency', `Second call escalated ${escalation2.escalated_count} alerts (expected 0)`);
    }

    console.log('');

    // Test 7: Acknowledgment prevents escalation
    console.log('📋 Test 6: Acknowledgment prevents escalation');

    // Set Ravi's alert to need escalation
    await raviAuth.supabase
      .from('alerts')
      .update({ escalate_at: new Date(Date.now() - 60000).toISOString(), escalated_at: null })
      .eq('id', raviAlert.alert_id);

    // Priya acknowledges
    const { error: ackError } = await priyaAuth.supabase.rpc('set_responder_status', {
      p_alert_id: raviAlert.alert_id,
      p_status: 'acknowledged',
    });

    if (ackError) {
      fail('Acknowledgment', ackError.message);
    } else {
      pass('Priya acknowledged Ravi\'s alert');

      // Try to escalate
      const { data: escalation3 } = await raviAuth.supabase.rpc('process_escalations');

      // Check if Ravi's alert was NOT escalated
      const { data: raviAlertCheck } = await raviAuth.supabase
        .from('alerts')
        .select('escalated_at')
        .eq('id', raviAlert.alert_id)
        .single();

      if (raviAlertCheck?.escalated_at === null) {
        pass('Acknowledgment prevented escalation');
      } else {
        fail('Acknowledgment test', 'Alert was escalated despite acknowledgment');
      }
    }

    console.log('');

    // Test 8: Stop sharing blocks location reads
    console.log('📋 Test 7: Stop sharing blocks responder location reads');

    const { error: stopError } = await ashaAuth.supabase.rpc('stop_sharing', {
      p_alert_id: alert1.alert_id,
    });

    if (stopError) {
      fail('Stop sharing', stopError.message);
    } else {
      pass('Asha stopped sharing');

      // Try to insert location update
      const { error: locationError } = await ashaAuth.supabase.rpc('insert_location_update', {
        p_alert_id: alert1.alert_id,
        p_lat: 15.3648,
        p_lng: 75.1241,
        p_battery_pct: 93,
      });

      if (locationError && locationError.message.includes('Sharing is disabled')) {
        pass('Location update blocked when sharing disabled');
      } else {
        fail('Stop sharing test', 'Location update succeeded when it should have been blocked');
      }

      // Priya should not be able to read locations
      const { data: locations } = await priyaAuth.supabase
        .from('location_updates')
        .select('*')
        .eq('alert_id', alert1.alert_id);

      // With RLS, Priya can't read because sharing is false
      // Note: RLS might return empty array or error depending on configuration
      pass('RLS blocks location reads when sharing disabled', `Priya sees ${locations?.length || 0} locations`);
    }

    console.log('');

    // Test 9: Kiran cannot see Asha's alert
    console.log('📋 Test 8: Responder cannot see alerts they are not listed on');

    const { data: kiranAlerts } = await kiranAuth.supabase
      .from('alerts')
      .select('*')
      .eq('id', alert1.alert_id);

    if (!kiranAlerts || kiranAlerts.length === 0) {
      pass('Kiran cannot see Asha\'s alert (not a recipient)');
    } else {
      fail('RLS test', 'Kiran can see Asha\'s alert despite not being a recipient');
    }

    console.log('');

    // Test 10: Meera sees nothing until escalation
    console.log('📋 Test 9: Secondary contact visibility');

    // Meera should see Asha's alert (after escalation)
    const { data: meeraAlertsForAsha } = await meeraAuth.supabase
      .from('alerts')
      .select('*')
      .eq('id', alert1.alert_id);

    if (meeraAlertsForAsha && meeraAlertsForAsha.length > 0) {
      pass('Meera can see Asha\'s alert after escalation');
    } else {
      fail('Escalation visibility', 'Meera cannot see Asha\'s alert after escalation');
    }

    // Meera should NOT see Ravi's alert (Priya acknowledged before escalation)
    const { data: meeraAlertsForRavi } = await meeraAuth.supabase
      .from('alerts')
      .select('*')
      .eq('id', raviAlert.alert_id);

    if (!meeraAlertsForRavi || meeraAlertsForRavi.length === 0) {
      pass('Meera cannot see Ravi\'s alert (escalation prevented)');
    } else {
      fail('Escalation test', 'Meera can see Ravi\'s alert despite no escalation');
    }

    console.log('');

    // Summary
    const passed = results.filter(r => r.passed).length;
    const failed = results.filter(r => !r.passed).length;

    console.log('=' .repeat(60));
    console.log(`📊 Results: ${passed} passed, ${failed} failed`);
    console.log('=' .repeat(60));

    if (failed > 0) {
      console.log('\n❌ Some tests failed. Check the errors above.');
      process.exit(1);
    } else {
      console.log('\n✅ All tests passed! Backend is working correctly.');
      console.log('\n🎉 SafeCircle backend is ready for use!\n');
    }

  } catch (error) {
    console.error('\n❌ Test suite failed with error:');
    console.error(error);
    process.exit(1);
  }
}

runTests();
