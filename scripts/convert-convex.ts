/**
 * Converts supabase/data/workouts.jsonl (the Convex export) into SQL.
 *
 *   pnpm db:seed                                  → supabase/seed.sql (local user me@example.com / password + all sessions)
 *   pnpm db:seed --user-id <uuid> --out <file>    → production import SQL for an existing user (no user creation)
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { convexToSeedSql, type ConvexWorkout } from '@/lib/import/convex'

const INPUT = 'supabase/data/workouts.jsonl'
const LOCAL_USER_ID = '00000000-0000-4000-8000-000000000001'
const LOCAL_USER = { email: 'me@example.com', password: 'password' }
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const { values } = parseArgs({
  options: {
    'user-id': { type: 'string' },
    out: { type: 'string' },
  },
})

const userId = values['user-id']
if (userId !== undefined && !UUID_RE.test(userId)) {
  console.error(`--user-id must be a UUID, got "${userId}"`)
  process.exit(1)
}
if (userId !== undefined && values.out === undefined) {
  console.error('--user-id needs --out <file> (production import SQL must not overwrite supabase/seed.sql)')
  process.exit(1)
}

const rows = readFileSync(INPUT, 'utf8')
  .split('\n')
  .filter(line => line.trim() !== '')
  .map(line => JSON.parse(line) as ConvexWorkout)

const out = values.out ?? 'supabase/seed.sql'
const sql = userId
  ? convexToSeedSql(rows, { userId })
  : convexToSeedSql(rows, { userId: LOCAL_USER_ID, createLocalUser: LOCAL_USER })

writeFileSync(out, sql)
console.log(`Wrote ${rows.length} workouts to ${out}`)
