import { readFileSync, readdirSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'

export const anna = '00000000-0000-4000-8000-000000000001'
export const bruno = '00000000-0000-4000-8000-000000000002'

// Older Supabase projects grant everything to anon and authenticated by default:
// the migrations must hold there too.
const supabase = `
  create role anon; create role authenticated; create role service_role bypassrls;
  create schema auth;
  create table auth.users (id uuid primary key, email text);
  create function auth.uid() returns uuid language sql stable
    as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  grant usage on schema auth, public to anon, authenticated, service_role;
  alter default privileges in schema public grant all on tables to anon, authenticated;
  alter default privileges in schema public grant all on functions to anon, authenticated;
  insert into auth.users values ('${anna}', 'anna@example.org'), ('${bruno}', 'bruno@example.org');`

/** With `before`, stops ahead of that migration: `migrate()` applies the rest. */
export async function database(before) {
  const db = await PGlite.create()
  await db.exec(supabase)
  const folder = new URL('../supabase/migrations/', import.meta.url)
  const files = readdirSync(folder).sort()
  const migrate = async until => {
    while (files.length && !(until && files[0] >= until)) await db.exec(readFileSync(new URL(files.shift(), folder), 'utf8'))
  }
  await migrate(before)
  const as = (role, user, sql, params) => db.transaction(async tx => {
    await tx.query(`select set_config('request.jwt.claim.sub', $1, true)`, [user ?? ''])
    await tx.exec('set local role ' + role)
    return (await tx.query(sql, params)).rows
  })
  return { db, as, migrate, server: (sql, params) => as('service_role', null, sql, params) }
}
