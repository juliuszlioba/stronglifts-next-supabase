import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { convexToSeedSql, type ConvexWorkout } from '@/lib/import/convex'

function readJsonl(path: string): ConvexWorkout[] {
  return readFileSync(path, 'utf8')
    .split('\n')
    .filter(line => line.trim() !== '')
    .map(line => JSON.parse(line) as ConvexWorkout)
}

// Counts the `(...)` tuples in the values list of every `insert into public.<table>`.
function countValueTuples(sql: string, table: string): number {
  const re = new RegExp(`insert into public\\.${table}\\s*\\([^)]*\\)\\s*values`, 'gi')
  let count = 0
  for (const match of sql.matchAll(re)) {
    let depth = 0
    for (let i = match.index + match[0].length; i < sql.length; i++) {
      const ch = sql[i]
      if (ch === "'") {
        i = sql.indexOf("'", i + 1)
        continue
      }
      if (ch === '(') {
        if (depth === 0) count++
        depth++
      } else if (ch === ')') depth--
      else if (ch === ';' && depth === 0) break
    }
  }
  return count
}

const rows = readJsonl('supabase/data/workouts.jsonl')

test('converts the real export', () => {
  const sql = convexToSeedSql(rows, { userId: 'u' })
  expect(sql.match(/insert into public\.workouts/gi)?.length).toBeGreaterThan(0)
  expect(countValueTuples(sql, 'workouts')).toBe(64)
  expect(countValueTuples(sql, 'workout_exercises')).toBe(267) // 192 main + 75 assistance
  expect(sql).not.toMatch(/auth\.users/)
})

test('maps one row exactly', () => {
  const one = [{ _id: 'k1', _creationTime: 1793082191198, day: '2026-11-26', workoutType: 'workout_b' as const,
    squat: 4, squat_wgt: 102.5, squat_status: 'keep', deadlift: 0, deadlift_wgt: 115, planks: 2 }]
  const sql = convexToSeedSql(one, { userId: 'u' })
  expect(sql).toContain("'squat', 102.5, 4, 5, 'keep'")
  expect(sql).toContain("'deadlift', 115, 0, 1, 'keep'") // missing status → keep, 0 sets kept
  expect(sql).toContain("'planks', null, 2, 3, null")
  expect(convexToSeedSql(one, { userId: 'u' })).toBe(sql) // deterministic ids
})

test('local user block only when asked', () => {
  expect(convexToSeedSql([], { userId: 'u', createLocalUser: { email: 'me@example.com', password: 'password' } })).toMatch(/insert into auth\.users/i)
})
