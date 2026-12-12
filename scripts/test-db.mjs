import { PGlite } from '@electric-sql/pglite';
import { uuid_ossp } from '@electric-sql/pglite/contrib/uuid_ossp';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { readFileSync } from 'node:fs';

const db = new PGlite({ extensions: { uuid_ossp, pgcrypto } });
let sql;
try {
  sql = `CREATE ROLE anon;
    CREATE ROLE authenticated;
    CREATE ROLE service_role BYPASSRLS;
    CREATE SCHEMA auth;
    GRANT USAGE ON SCHEMA auth TO authenticated, anon;
    CREATE TABLE auth.users(id uuid PRIMARY KEY, raw_user_meta_data jsonb, raw_app_meta_data jsonb);
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS
      'SELECT current_setting(''request.jwt.claim.sub'', true)::uuid';
    CREATE PUBLICATION supabase_realtime;`;
  await db.exec(sql);
  const migration = readFileSync('supabase/migrations/0001_safecircle.sql', 'utf8');
  for (sql of [migration, migration, readFileSync('supabase/tests/scenarios.sql', 'utf8')]) {
    await db.exec(sql);
  }
  console.log('Migration, repeat migration and database scenarios passed');
} catch (error) {
  const pos = Number(error.position);
  console.error(error.message, error.detail, error.where, sql?.slice(pos - 60, pos + 100));
  process.exitCode = 1;
} finally {
  await db.close();
}
