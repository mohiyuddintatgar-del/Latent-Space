# SafeCircle

A personal emergency SOS and trusted-responder coordination platform with full Supabase backend and Next.js App Router frontend. **All emergencies are SIMULATED** — this system never contacts real emergency services.

## Tech Stack

- **Frontend**: Next.js App Router, React, Tailwind CSS, Leaflet Maps, Lucide Icons
- **Backend**: Supabase (Auth, Postgres, Realtime, pg_cron) plus Next.js server routes
- **Persistence**: 100% Supabase Postgres

## Setup & Running

1. **Environment Variables**: Create `.env.local` based on `.env.example`:
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key-here
   SUPABASE_SERVICE_ROLE_KEY=your-service-role-key-here
   ```
2. **Database Migration**: Run `supabase/migrations/0001_safecircle.sql` in your Supabase SQL Editor.
3. **Seed Demo Data**: `npm run demo-setup` (or `curl -X POST http://localhost:3000/api/demo-setup`).
4. **Run Development Server**: `npm run dev`
5. **Verify Backend**: `npm run verify`
