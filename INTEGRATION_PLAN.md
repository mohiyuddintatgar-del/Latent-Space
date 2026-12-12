# Frontend-Backend Integration Plan

## Current State
- **Frontend**: Uses `src/lib/demo-store.ts` with localStorage, BroadcastChannel sync
- **Backend**: Complete Supabase setup with Auth, RLS, RPC functions, Realtime

## Integration Strategy

### Phase 1: Create Supabase Adapter Layer (CURRENT)
Create `src/lib/supabase-adapter.ts` that:
1. Wraps all Supabase RPC calls
2. Maintains the same interface as `demo-store.ts`
3. Uses `lib/supabase/browser.ts` client
4. Handles Supabase Auth instead of demo email/password
5. Subscribes to Realtime instead of BroadcastChannel

### Phase 2: Type Mapping
Map frontend types (`src/lib/types.ts`) to backend types (`lib/types.ts`):
- `is_sharing_location` ↔ `sharing`
- `via_escalation` ↔ `added_by === 'escalation'`
- `IncidentStatus: 'open' | 'closed'` ↔ `'active' | 'resolved'`
- `ResponderProgressStatus: 'pending'` → handle client-side (no DB record)

### Phase 3: Update SafeCircleProvider
- Add feature flag: `USE_SUPABASE_BACKEND` (default: false for now)
- Keep demo-store as fallback
- Switch based on env var or feature flag

### Phase 4: RPC Function Mapping
Frontend → Backend RPC:
- `createAlert()` → `supabase.rpc('create_alert', {p_lat, p_lng, p_battery_pct})`
- `recordLocationUpdate()` → `supabase.rpc('insert_location_update', ...)`
- `updateResponderStatus()` → `supabase.rpc('set_responder_status', ...)`
- `resolveAlert()` → `supabase.rpc('resolve_alert', ...)`
- `stopSharingLocation()` → `supabase.rpc('stop_sharing', ...)`
- `processEscalations()` → `supabase.rpc('process_escalations')`

## Implementation Steps

1. ✅ Merge frontend and backend branches
2. ✅ Resolve package.json conflicts
3. 🔄 Create Supabase adapter layer
4. 🔄 Add environment-based switching
5. ⏳ Update SafeCircleProvider to use adapter
6. ⏳ Test with real Supabase backend
7. ⏳ Update demo-setup page to use Supabase
8. ⏳ Add Realtime subscriptions

## Status: Ready to implement adapter layer
