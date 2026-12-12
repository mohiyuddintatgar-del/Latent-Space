# SafeCircle Backend

A simulated personal emergency SOS and trusted-responder coordination system. **All emergencies are SIMULATED** — this system never contacts real emergency services.

## Architecture

- **Backend**: Next.js 14+ App Router (TypeScript) + Supabase (PostgreSQL, Auth, Realtime)
- **No UI**: This is a backend-only implementation with API routes and database functions
- **No Mock State**: All data persists in Supabase; no localStorage or in-memory state

## Setup Checklist

Follow these steps in order:

### 1. Create Supabase Project

1. Go to https://supabase.com/dashboard
2. Create a new project
3. Wait for the project to finish provisioning (~2 minutes)
4. Keep the dashboard tab open

### 2. Configure Environment Variables

1. Copy `.env.example` to `.env.local`:
   ```bash
   cp .env.example .env.local
   ```

2. Fill in your Supabase credentials from: **Settings → API**
   - `NEXT_PUBLIC_SUPABASE_URL`: Your Project URL
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`: Your `anon` `public` key
   - `SUPABASE_SERVICE_ROLE_KEY`: Your `service_role` `secret` key ⚠️ NEVER expose this to the client!

3. Verify your environment:
   ```bash
   npm run check-env
   ```

### 3. Install Dependencies

```bash
npm install
```

### 4. Run the SQL Migration

1. Go to your Supabase dashboard: **SQL Editor**
2. Create a new query
3. Copy the **entire contents** of `supabase/migrations/0001_safecircle.sql`
4. Paste into the SQL Editor
5. Click **Run** (or press Ctrl+Enter)
6. Verify no errors appear (the migration is idempotent and safe to re-run)

**What it creates:**
- 10 tables (profiles, alerts, incidents, location_updates, etc.)
- 9 RPC functions (create_alert, process_escalations, etc.)
- Row Level Security policies on all tables
- Indexes for performance
- Realtime publication setup

### 5. Enable pg_cron (Recommended)

pg_cron handles automatic escalation processing every 5 seconds.

**For Supabase Cloud:**

1. Go to **Database → Extensions**
2. Search for `pg_cron`
3. Click **Enable** next to pg_cron

The migration already scheduled the cron job. Verify it's running:

```sql
SELECT * FROM cron.job WHERE jobname = 'process-escalations';
```

**Without pg_cron:** The system falls back to client-side calls every 3 seconds (authenticated clients can call `process_escalations()`), or you can hit `/api/escalations/process` from an external cron job.

### 6. Seed Demo Data

```bash
npm run dev
# In another terminal:
npm run demo-setup
```

Or manually:
```bash
curl -X POST http://localhost:3000/api/demo-setup
```

**This creates:**
- **Users**: Asha, Ravi, Neha (all password: `demo1234`)
- **Responders**: Priya, Kiran, Meera (all password: `demo1234`)
- **Trusted contacts**: 
  - Asha: primary Priya, secondary Meera
  - Ravi: primary Priya + Kiran, secondary Meera
  - Neha: primary Kiran, secondary Meera
- **Starting positions**: Near 15.3647°N, 75.1240°E (Asha and Ravi 60m apart, Neha ~2km away)

All accounts are immediately usable (email confirmed).

### 7. Verify Backend

Run the automated test suite:

```bash
npm run verify
```

**Tests verified:**
1. ✅ Demo accounts exist
2. ✅ Cancel creates nothing (no active alerts initially)
3. ✅ Double tap returns same alert
4. ✅ Incident grouping (Asha + Ravi share one incident, Neha gets separate)
5. ✅ Escalation fires after 30s window
6. ✅ Escalation is idempotent
7. ✅ Acknowledgment prevents escalation
8. ✅ Stop sharing blocks location reads
9. ✅ Responder cannot see alerts they're not listed on
10. ✅ Secondary contact visibility works correctly

If all tests pass, you're ready to build your UI!

## Troubleshooting

### ❌ "Missing environment variables"

**Solution**: Run `npm run check-env` to see which variables are missing or invalid. Get your keys from Supabase dashboard: **Settings → API**.

### ❌ "relation \"profiles\" does not exist"

**Problem**: Migration not run or failed.

**Solution**: 
1. Go to Supabase SQL Editor
2. Run the entire `supabase/migrations/0001_safecircle.sql` file
3. Check for errors in the output
4. The migration is idempotent — safe to run multiple times

### ❌ "new row violates row-level security policy"

**Problem**: RLS is enabled but policies aren't set up correctly, or you're not authenticated.

**Solution**: 
1. Verify the migration ran completely (check the RLS section)
2. Make sure you're calling functions with an authenticated Supabase client
3. For demo-reset, use the service role key in the Authorization header

### ❌ pg_cron job not running

**Problem**: pg_cron extension not enabled.

**Solution**: 
1. Go to **Database → Extensions**
2. Enable pg_cron
3. Re-run the last section of the migration (pg_cron schedule)
4. Verify: `SELECT * FROM cron.job WHERE jobname = 'process-escalations';`

**Alternative**: Call `/api/escalations/process` from an external cron every 5 seconds, or rely on client-side backup calls.

### ❌ "process_escalations() does not exist"

**Problem**: Migration didn't complete.

**Solution**: Re-run the entire migration. It's idempotent and safe to run multiple times.

### ❌ Realtime not working

**Problem**: Realtime not enabled on tables.

**Solution**:
1. The migration handles this automatically
2. If needed, manually: **Database → Replication → Enable Realtime** for these tables:
   - alerts
   - alert_recipients
   - location_updates
   - responder_status
   - notifications
   - incidents
   - event_log

### ❌ Demo accounts already exist but contacts are wrong

**Solution**: Re-run demo-setup. It's idempotent and will update profiles and recreate contacts correctly:
```bash
npm run demo-setup
```

### ❌ Need to reset everything

**Solution**: Use demo-reset (requires service role key):
```bash
curl -X POST http://localhost:3000/api/demo-reset \
  -H "Authorization: Bearer YOUR_SERVICE_ROLE_KEY"
```

This wipes all alerts/incidents and restores the starting state.

## API Routes

All routes return JSON.

### `POST /api/demo-setup`

Creates demo accounts and seed data. Idempotent (safe to re-run).

**Response:**
```json
{
  "success": true,
  "accounts": [
    { "email": "asha@demo.local", "id": "...", "name": "Asha", "role": "user" }
  ],
  "message": "Demo setup complete. Use password \"demo1234\" for all accounts."
}
```

### `POST /api/demo-reset`

**Service role only**. Wipes all alerts, incidents, and related data. Restores contacts and settings to initial state.

**Request:**
```bash
curl -X POST http://localhost:3000/api/demo-reset \
  -H "Authorization: Bearer YOUR_SERVICE_ROLE_KEY"
```

**Response:**
```json
{
  "success": true,
  "message": "Demo reset complete. All alerts cleared, contacts and settings restored."
}
```

### `POST /api/escalations/process`

Manually triggers escalation processing. Useful for external cron jobs.

**Response:**
```json
{
  "success": true,
  "escalated_count": 2
}
```

### `GET /api/health`

Health check: reports schema status and pg_cron availability.

**Response:**
```json
{
  "healthy": true,
  "checks": {
    "timestamp": "2026-12-12T12:00:00.000Z",
    "schema_exists": true,
    "escalations_function": true,
    "pg_cron_available": true
  }
}
```

## Database Functions (RPC)

Call these from the client using `supabase.rpc('function_name', args)`:

### Core Functions

- **`create_alert(p_lat, p_lng, p_battery_pct)`**: Creates an alert, finds or creates an incident, notifies primary contacts. Returns `{ alert_id, incident_id, existing }`. Idempotent (double-tap returns the same alert).

- **`insert_location_update(p_alert_id, p_lat, p_lng, p_battery_pct)`**: Owner uploads new position (only while alert is active and sharing enabled).

- **`set_responder_status(p_alert_id, p_status)`**: Responder changes status to `acknowledged`, `en_route`, or `resolved`. Order enforced. Acknowledging cancels pending escalation.

- **`advance_responder_position(p_alert_id)`**: Simulates responder movement toward user at 5 m/s.

- **`stop_sharing(p_alert_id)`**: Owner stops sharing location. Alert stays open but responders lose coordinate access.

- **`resolve_alert(p_alert_id)`**: Owner resolves their alert. When all alerts in an incident are resolved, the incident closes.

- **`get_incident_view(p_incident_id)`**: Returns incident data, but only alerts and positions the caller is authorized to see. Privacy-respecting aggregate view with representative location, responder ETAs, and distances.

- **`process_escalations()`**: Idempotent escalation processor. Adds secondary contacts to alerts where escalation window expired and no responder acknowledged. Called by pg_cron every 5 seconds, or manually by authenticated users.

### Example Usage

```typescript
import { supabase } from '@/lib/supabase/browser';

// Sign in
const { data: authData } = await supabase.auth.signInWithPassword({
  email: 'asha@demo.local',
  password: 'demo1234'
});

// Create alert
const { data: alert } = await supabase.rpc('create_alert', {
  p_lat: 15.3647,
  p_lng: 75.1240,
  p_battery_pct: 95
});

console.log('Alert created:', alert.alert_id);
console.log('Incident:', alert.incident_id);

// Upload location
await supabase.rpc('insert_location_update', {
  p_alert_id: alert.alert_id,
  p_lat: 15.3648,
  p_lng: 75.1241,
  p_battery_pct: 94
});

// Responder acknowledges
const { data: responderAuth } = await supabase.auth.signInWithPassword({
  email: 'priya@demo.local',
  password: 'demo1234'
});

await supabase.rpc('set_responder_status', {
  p_alert_id: alert.alert_id,
  p_status: 'acknowledged'
});

// Get incident view
const { data: incident } = await supabase.rpc('get_incident_view', {
  p_incident_id: alert.incident_id
});

console.log('Incident view:', incident);

// Resolve alert
await supabase.rpc('resolve_alert', {
  p_alert_id: alert.alert_id
});
```

## Key Features

### Privacy & Security
- **Row Level Security (RLS)** enabled on all tables
- Users see only their own data
- Responders see only alerts they're listed on
- Location coordinates blocked when sharing is disabled
- `get_incident_view` never leaks unauthorized alerts or positions
- Service role key never exposed to clients

### Incident Grouping
- Alerts within **150m** (default) and **5 minutes** (default) share one incident
- Each alert maintains its own recipients, acknowledgment, escalation, and resolution
- Incidents close only when **all** member alerts resolve

### Escalation
- **30-second** default escalation window (configurable 15-300s)
- If no responder acknowledges, secondary contacts are automatically added
- Acknowledgment cancels pending escalation
- Idempotent: running `process_escalations()` multiple times changes nothing after the first effective run

### Realtime
- Supabase Realtime enabled on: `alerts`, `alert_recipients`, `location_updates`, `responder_status`, `notifications`, `incidents`, `event_log`
- `REPLICA IDENTITY FULL` on key tables so revoked access propagates immediately

### No Duplicate Alerts
- Advisory locks prevent race conditions
- One active alert per user enforced with partial unique index
- Double-tap returns the existing alert

## Tables

- **profiles**: User/responder profiles (linked to `auth.users`)
- **trusted_contacts**: User → Responder relationships (primary/secondary tiers)
- **incidents**: Grouping container for nearby alerts
- **alerts**: Individual SOS triggers (coordinates stored separately)
- **alert_recipients**: Which responders see which alert (populated on trigger + escalation)
- **location_updates**: User position history (coordinates live ONLY here)
- **responder_status**: Responder acknowledgment and simulated position
- **notifications**: Per-responder, per-incident badge counts
- **settings**: Escalation window, incident radius, incident time window
- **event_log**: Audit trail of all actions

## Notes

- **Coordinates**: Never stored in `alerts` or `incidents` tables. Always in `location_updates`.
- **Simulated movement**: Responders move at 5 m/s when `en_route` (call `advance_responder_position` periodically).
- **Multi-account tabs**: Browser client uses `sessionStorage`, so each tab can be a different account.
- **Service role safety**: Admin client (`lib/supabase/admin.ts`) is server-only. Never import it in client code.

## Development

```bash
npm run dev
```

Access API at `http://localhost:3000/api/*`.

## Project Structure

```
safecircle-backend/
├── app/
│   └── api/
│       ├── demo-setup/route.ts       # Create demo accounts
│       ├── demo-reset/route.ts       # Reset to initial state
│       ├── escalations/process/route.ts  # Manual escalation trigger
│       └── health/route.ts           # Health check
├── lib/
│   ├── supabase/
│   │   ├── browser.ts                # Client for browser (anon key)
│   │   └── admin.ts                  # Server-only client (service role)
│   └── types.ts                      # TypeScript types for all tables
├── scripts/
│   ├── check-env.ts                  # Validate environment variables
│   └── verify-backend.ts             # End-to-end test suite
├── supabase/
│   ├── migrations/
│   │   └── 0001_safecircle.sql       # Complete schema migration
│   └── tests/
│       └── scenarios.sql             # SQL-based test scenarios
├── .env.example                      # Template for environment variables
├── .env.local                        # Your actual environment variables (not committed)
├── package.json
└── README.md
```

## Next Steps

1. **Build your UI**: Create pages/components that call the RPC functions
2. **Subscribe to Realtime**: Use Supabase Realtime to listen for updates
3. **Add authentication UI**: Let users sign in as different accounts
4. **Extend the backend**: Add more RPC functions or tables as needed

## License

Prototype for demonstration purposes only. Not for production use with real emergency services.
