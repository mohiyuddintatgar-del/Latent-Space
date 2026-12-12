# SafeCircle backend changes

- Restricted service operations and demo endpoints. Demo reset now scopes deletion to marked simulation accounts.
- Corrected cron scheduling, made health checks read-only and restricted role changes.
- Added profile provisioning, coordinate constraints and sharing checks for incident views and simulated movement.
- Added isolated migration, authorization, escalation, privacy and reset tests.
- Updated the build to Next.js 16 and React 19 with a pnpm lockfile.

See [setup and testing](README.md) for upgrade steps, environment variables and test coverage.
