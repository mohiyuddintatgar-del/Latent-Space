# SafeCircle backend

SafeCircle coordinates **simulated** SOS alerts and trusted responders. The Next.js UI uses Supabase Auth, database queries and Realtime. It never contacts emergency services. A notification is a database record. External push delivery is outside this project.

## Local checks

Use Node 22.14+ and pnpm 11. These checks need no credentials.

```sh
pnpm install --frozen-lockfile
pnpm test
pnpm typecheck
pnpm build
```

The database tests use an in-memory PostgreSQL instance (PGlite) with mock Supabase roles and auth. They apply the migration twice. They do not run hosted Auth, Realtime or pg_cron. Run the SQL scenarios only through the test runner.

## Supabase setup

1. Use a dedicated simulation project. The migration enables pg_cron when available and schedules escalation every five seconds.
2. Run [the complete migration](supabase/migrations/0001_safecircle.sql) in the Supabase SQL Editor as the database owner. For an existing installation, back up and reapply the full file manually. A migration runner may skip a previously recorded version. The script replaces SafeCircle function permissions and policies. It provisions a user profile on new Auth signups. Existing users need matching profiles.
3. Copy .env to .env.local. Only the public URL and publishable key belong in the tracked .env. Set private keys in .env.local and in your hosting environment. Set the project URL, public anon key and server service key. Generate separate random strings for CRON_SECRET and, if needed, DEMO_ADMIN_SECRET (at least 32 characters each). Keep all private values on the server and out of Git.
4. Run `pnpm check-env`, then `pnpm dev`. Visit /login to sign in with an existing Supabase email and password. GET /api/health should return 200. Check pg_cron_scheduled separately. It describes the schedule, not the outcome of past runs.
5. Without pg_cron, schedule POST /api/escalations/process every five seconds from a trusted scheduler using an Authorization bearer token equal to CRON_SECRET. There is no browser fallback.

Run `pnpm check-live` against the running server on port 3000 or pass a different base URL, for example `pnpm check-live http://127.0.0.1:3218`. This checks the database health response, login page and rejection of unauthenticated escalation requests. It reports whether the database scheduler is configured. To verify actual runs, check the latest status for `process-escalations` in Supabase Cron.

## Optional demo

Only on an isolated test project, set ENABLE_DEMO=true, DEMO_ADMIN_SECRET and a unique DEMO_PASSWORD of at least 16 characters. Restart the server. With localhost port 3000 running, use the following commands.

- `pnpm demo-setup` calls POST /api/demo-setup to seed six accounts and their contacts. It leaves existing passwords unchanged and refuses to adopt unmarked accounts, including legacy demo users.
- `pnpm verify` signs in as demo users and creates then resolves a simulated alert. It leaves history in the test project.
- `pnpm demo-reset` calls POST /api/demo-reset. It deletes alerts belonging to accounts marked safecircle_demo in server-controlled app metadata and removes their empty incidents. Accounts and contacts remain.

Both demo endpoints require a bearer token equal to DEMO_ADMIN_SECRET. Disable demo access outside isolated tests. Disabling the endpoints does not disable accounts.

## Database Functions (RPC)

Call these with an authenticated Supabase client.

### Core Functions

- **`create_alert(p_lat, p_lng, p_battery_pct)`**: Creates an alert, finds or creates an incident, notifies primary contacts. Returns `{ alert_id, incident_id, existing }`. Idempotent (double-tap returns the same alert).

- **`insert_location_update(p_alert_id, p_lat, p_lng, p_battery_pct)`**: Owner uploads new position (only while alert is active and sharing enabled).

- **`set_responder_status(p_alert_id, p_status)`**: Responder changes status to `acknowledged`, `en_route`, or `resolved`. Order enforced. Acknowledging cancels pending escalation.

- **`advance_responder_position(p_alert_id)`**: Simulates responder movement toward user at 5 m/s.

- **`stop_sharing(p_alert_id)`**: Owner stops sharing location. Alert stays open but responders lose coordinate access.

- **`resolve_alert(p_alert_id)`**: Owner resolves their alert. When all alerts in an incident are resolved, the incident closes.

- **`get_incident_view(p_incident_id)`**: Returns incident data, but only alerts and positions the caller is authorized to see. Privacy-respecting aggregate view with representative location, responder ETAs, and distances.

- **advance_responder_position(p_alert_id)** moves a simulated responder only while sharing is active.

## Scheduling and privacy

The default escalation window is 30 seconds. Acknowledgement prevents escalation. Alerts within 150 metres and five minutes can share an incident. Each alert has independent recipients. The incident closes after all its alerts resolve.

Stopping sharing blocks further location updates and responder reads. Owners retain location history. Clients must clear cached positions when sharing ends. Revoking read access cannot erase copies already delivered.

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

## License

Prototype for demonstration purposes only. Not for production use with real emergency services.
