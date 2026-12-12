import { loadEnvFile } from 'node:process';
import { existsSync } from 'node:fs';
import { z } from 'zod';

if (existsSync('.env.local')) loadEnvFile('.env.local');
const schema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.string().url().refine(value =>
    /^https:\/\//.test(value) || /^http:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/.test(value)),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(20),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(20),
  CRON_SECRET: z.string().min(32),
  ...(process.env.ENABLE_DEMO === 'true' ? {
    DEMO_ADMIN_SECRET: z.string().min(32),
    DEMO_PASSWORD: z.string().min(16),
  } : {}),
});
const result = schema.safeParse(process.env);
if (!result.success) {
  for (const issue of result.error.issues) console.error('Invalid or missing', issue.path.join('.'));
  process.exitCode = 1;
} else if (new Set(Object.values(result.data)).size !== Object.keys(result.data).length) {
  console.error('Use separate values for all keys, passwords and secrets');
  process.exitCode = 1;
} else {
  console.log('Configuration format OK');
}
