# SafeCircle — Personal Emergency SOS & Trusted Responder Coordination (Frontend Prototype)

> **Demo mode notice:** All emergencies, telemetry traces, battery drain, and responder movements in SafeCircle are **simulated** for prototype testing. SafeCircle never contacts real emergency services.

SafeCircle is a mobile-first Next.js App Router PWA designed for calm, high-contrast personal emergency SOS coordination. It runs entirely on reactive client-side demo data with **cross-tab real-time synchronization** (`BroadcastChannel`, `localStorage`, and 3-second polling) and **per-tab sessions** (`sessionStorage`), allowing you to sign in as different users and responders across multiple browser tabs at the same time.

---

## Tech Stack

- **Framework:** Next.js 16 (App Router), React 19, TypeScript
- **Styling & UI:** Tailwind CSS v4, shadcn-style UI components (`src/components/ui/`), `lucide-react`, self-hosted **Atkinson Hyperlegible** font (`@fontsource/atkinson-hyperlegible`)
- **Maps:** `react-leaflet` + `leaflet` with OpenStreetMap tiles (client-only via `next/dynamic(..., { ssr: false })`)
- **PWA:** `public/manifest.json`, `public/icon.svg`, and `public/sw.js`

---

## Quick Start

```powershell
npm install
npm run dev
```

Open `http://localhost:3000` in your browser.

### Multi-Tab Testing Walkthrough

1. **Tab 1 (User):** Open `/login` and tap **Asha** (password for all accounts is `demo1234`).
2. **Tab 2 (Responder):** Open a second tab to `/login` and tap **Priya** (Asha's primary contact).
3. **Tab 3 (Secondary Responder):** Open a third tab to `/login` and tap **Meera** (secondary contact).
4. **SOS & Cancel:** In Asha's tab, tap **SOS** to trigger the timestamp-based 5-second countdown, then tap **Cancel SOS** — nothing is created in the database.
5. **Active SOS & Escalation:** Tap **SOS** again and let the countdown finish. Priya immediately sees Asha's incident card; Meera sees nothing until the escalation window (default `30 s`, configurable down to `15 s`) expires without an acknowledgment.
6. **Multi-User Incident Grouping:** Open another tab as **Ravi** (starts 60 m from Asha) and trigger SOS — Ravi groups into Asha's open incident with a `"New person"` badge for Priya. Trigger SOS as **Neha** (2 km away) — Neha opens a separate incident, and Priya cannot see Neha's alert because Priya is not in Neha's trusted circle.
7. **Privacy & Ending:** Tap **Stop sharing** (alert stays open, responder coordinates disappear immediately) or **I'm safe — resolve** (closes alert and closes the incident once all member alerts are resolved).

---

## Demo Accounts

All demo accounts share the password `demo1234`:

| Account | Role | Starting Position | Trusted Contacts |
| :--- | :--- | :--- | :--- |
| **Asha** | User | `15.3647, 75.1240` | Primary: Priya · Secondary: Meera |
| **Ravi** | User | ~60 m from Asha | Primary: Priya, Kiran · Secondary: Meera |
| **Neha** | User | ~2 km from Asha | Primary: Kiran · Secondary: Meera |
| **Priya** | Responder | ~283 m away | — |
| **Kiran** | Responder | ~412 m away | — |
| **Meera** | Responder | ~651 m away | — |

---

## Pages & Routes

| Route | File | Purpose |
| :--- | :--- | :--- |
| `/` | `src/app/page.tsx` | **User Home:** Large round SOS button, full-screen 5 s timestamp-based countdown with vibration & Cancel, trusted circle summary, Simulated/Real GPS toggle, battery override slider, and escalation/grouping settings. |
| `/alert` | `src/app/alert/page.tsx` | **Active SOS:** Live OpenStreetMap with walking trail, responder pins, `"Last updated X s ago"` + 15 s stale signal warning, escalation countdown, responder distance/ETA (`~5 m/s`), **"Stop sharing"**, and **"I'm safe — resolve"**. |
| `/contacts` | `src/app/contacts/page.tsx` | **Contacts:** Add, switch between Primary/Secondary, and remove trusted responder accounts. |
| `/responder` | `src/app/responder/page.tsx` | **Responder Console:** Authorized incident cards, representative mean location map, `"New person"` badge, and per-alert **Ack**, **En Route** (5 m/s simulation), and **Resolved** buttons. |
| `/history` | `src/app/history/page.tsx` | **History:** Chronological timestamped audit timeline filtered to the active user or responder. |
| `/login` | `src/app/login/page.tsx` | **Login:** Email/password sign-in plus one-tap demo account buttons stored per-tab in `sessionStorage`. |
| `/demo-setup` | `src/app/demo-setup/page.tsx` | **Demo Setup:** Inspects all 6 demo accounts, active counts, and includes **"Reset demo data"**. |

---

## How It Works

1. **Per-Tab Auth + Cross-Tab State:** Each browser tab stores its signed-in profile ID in `sessionStorage` (`safecircle_session_user_id`), while the shared demo database (`safecircle_demo_db_v1`) lives in `localStorage` and broadcasts mutations immediately via `BroadcastChannel("safecircle_demo_sync")` and `storage` events, backed by a 3-second polling loop.
2. **SOS Countdown & Single-Alert Guard:** Tapping SOS sets a target timestamp `Date.now() + 5000` (not tick counting) and vibrates if supported. Cancelling clears the target timestamp and writes nothing. `createAlert()` enforces at most one active alert per user.
3. **Incident Grouping & Strict Privacy:** `createAlert()` checks open incidents for any active member within `grouping_radius_m` (default `150 m`) and `grouping_window_sec` (default `300 s`). Coordinates are stored only in `location_updates` (never on `alerts` or `incidents`). `getAuthorizedResponderIncidents()` exposes an alert only if the responder is in `alert_recipients`, strips coordinates immediately when `status !== 'active'` or `!is_sharing_location`, and computes the representative mean location solely from authorized, visible members.
4. **Telemetry & Escalation:** While an alert is active and sharing, `SafeCircleProvider` inserts a `location_updates` point every 3 seconds (simulated walking trace or `navigator.geolocation.watchPosition` + Battery API fallback) and runs idempotent `processEscalations()` + `tickEnRouteResponders()` every 3 seconds.

---

## Function Reference

### `src/lib/demo-store.ts` (State, Sync, Business Rules & Privacy)

- **Sync & Storage**
  - `loadDemoDatabase()`: Loads `DemoDatabase` from `localStorage` or initializes it via `createInitialDemoDatabase()`.
  - `saveDemoDatabase(db)`: Persists `DemoDatabase` to `localStorage` and triggers `notifyDemoSync()`.
  - `notifyDemoSync()` / `subscribeDemoSync(callback)`: Broadcasts and listens for cross-tab database updates via `BroadcastChannel`, `storage` events, and custom window events.
  - `resetDemoDatabase()`: Restores all 6 profiles, default trusted contacts, and clean empty alerts/incidents/logs.
- **Session & Auth**
  - `getSessionUserId()` / `setSessionUserId(userId)` / `clearSessionUserId()`: Manages per-tab signed-in user ID in `sessionStorage`.
  - `authenticateDemoUser(email, password)`: Validates email + `demo1234` password and sets the tab session.
- **Settings & Contacts**
  - `getUserSettings(db, userId)`: Returns `UserSettings` for a user (defaults: `30 s` escalation, `150 m` / `300 s` grouping, `'simulated'` mode).
  - `updateUserSettings(userId, patch)`: Clamps and saves escalation window (`15–300 s`), grouping radius/window, and location mode.
  - `upsertTrustedContact(userId, contactId, tier)` / `removeTrustedContact(userId, trustedContactId)`: Adds, updates (`primary`/`secondary`), or removes trusted responder links and appends an `event_log` entry.
- **Alerts, Telemetry & Escalation**
  - `getLatestLocationForAlert(db, alertId)`: Returns the newest `LocationUpdate` for an alert.
  - `createAlert({ userId, lat, lng, batteryPct })`: Creates at most one active alert per user, groups into a nearby open incident or opens a new incident, records initial telemetry, notifies primary contacts only, and upserts unique `(responder_id, incident_id)` notifications.
  - `recordLocationUpdate({ alertId, userId, lat, lng, batteryPct })`: Appends telemetry only while the alert is `active` and `is_sharing_location` is `true`.
  - `processEscalations()`: Idempotently escalates unacknowledged active alerts whose `escalate_at` timestamp has passed by adding secondary contacts to `alert_recipients` and logging the escalation.
- **Responder Actions & Privacy Controls**
  - `updateResponderStatus({ alertId, responderId, status })`: Updates only the calling responder's own status (`acknowledged`, `en_route`, `resolved`) for an authorized alert.
  - `tickEnRouteResponders(responderIdFilter?, elapsedSec?)`: Moves `en_route` responders toward the user's latest location at `5 m/s` while sharing is active.
  - `markIncidentNotificationRead(responderId, incidentId)`: Clears the `"New person"` badge for an incident notification.
  - `stopSharingLocation(alertId, userId)` / `resumeSharingLocation(alertId, userId)`: Toggles `is_sharing_location` on an active alert; stopping immediately revokes responder access to coordinates.
  - `resolveAlert(alertId, userId)`: Marks the alert `resolved`, stops sharing, and closes the parent incident only if all member alerts are `resolved`.
- **Authorized Projections**
  - `getAuthorizedResponderIncidents(db, responderId)`: Returns only incidents and member alerts authorized via `alert_recipients`, strips coordinates when inactive or hidden, and computes representative mean coordinates strictly from visible members.
  - `getVisibleEventLog(db, viewer)`: Filters `event_log` entries to those visible to the signed-in user or responder.

### `src/lib/geo.ts` (Geodesic & Formatting Helpers)

- `haversineMeters(lat1, lng1, lat2, lng2)`: Great-circle distance in meters between two WGS84 coordinates.
- `offsetLatLng(lat, lng, northMeters, eastMeters)`: Offsets a coordinate by meter deltas.
- `moveTowards(fromLat, fromLng, toLat, toLng, stepMeters)`: Advances a responder coordinate toward a target by `stepMeters`.
- `nextWalkingPoint(currentLat, currentLng, stepIndex)`: Computes the next simulated walking coordinate.
- `formatDistance(meters)` / `formatEstimatedEta(meters)` / `formatTimeAgo(isoTimestamp, nowMs)`: Human-readable distance, estimated ETA at `5 m/s`, and relative timestamps.

### `src/lib/demo-seed.ts` (Seed Data)

- `createInitialDemoDatabase(now?)`: Generates the initial 6 `DEMO_PROFILES`, `trusted_contacts`, default `settings`, and initial `event_log` entry.

### `src/components/safecircle-provider.tsx` (React Context & Loops)

- `SafeCircleProvider` / `useSafeCircle()`: Exposes reactive state (`hydrated`, `db`, `currentUser`, `currentSettings`, `nowMs`, `batteryPct`, `batteryOverride`, `gpsState`, `telemetryPausedForTest`) and action handlers (`loginWithEmail`, `loginQuickAccount`, `logout`, `resetDemo`, `triggerSosNow`, `stopSharing`, `resumeSharing`, `resolveMyAlert`, `saveSettings`, `setLocationMode`, `saveContact`, `deleteContact`, `setResponderProgress`, `clearIncidentNewBadge`).

---

## Verification Commands

```powershell
npx tsc --noEmit
npm run lint
npm run build
```
