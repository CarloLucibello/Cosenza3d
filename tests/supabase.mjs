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

export async function database() {
  const db = await PGlite.create()
  await db.exec(supabase)
  const folder = new URL('../supabase/migrations/', import.meta.url)
  for (const file of readdirSync(folder).sort()) await db.exec(readFileSync(new URL(file, folder), 'utf8'))
  const as = (role, user, sql, params) => db.transaction(async tx => {
    await tx.query(`select set_config('request.jwt.claim.sub', $1, true)`, [user ?? ''])
    await tx.exec('set local role ' + role)
    return (await tx.query(sql, params)).rows
  })
  return { db, as, server: (sql, params) => as('service_role', null, sql, params) }
}
