import { expect, test } from 'vitest'
import type { MainLiftId, WorkoutType } from '@/lib/domain/catalog'
import type { LiftEntry, WorkoutRecord } from '@/lib/domain/types'
import {
  filterRange,
  liftLog,
  liftSeries,
  xDomain,
  yAxis,
  type LiftPoint,
} from '@/lib/domain/chart'

type LiftSpec = [MainLiftId, number, LiftEntry['decision']]

function w(day: string, type: WorkoutType, lifts: LiftSpec[]): WorkoutRecord {
  return {
    id: `${day}-${type}`,
    day,
    type,
    createdAt: `${day}T08:00:00.000Z`,
    lifts: lifts.map(([liftId, weightKg, decision]) => ({
      liftId,
      weightKg,
      setsDone: decision === 'increase' ? 5 : 4,
      setsTotal: 5,
      decision,
    })),
    assistance: [],
  }
}

// Newest first, as the app passes it. Squat: 107.5, 110, 112.5, then a reset to 100.
const history: WorkoutRecord[] = [
  w('2026-11-26', 'workout_b', [['squat', 102.5, 'keep'], ['overheadPress', 35, 'increase']]),
  w('2026-11-24', 'workout_a', [['squat', 100, 'increase'], ['benchPress', 45, 'increase']]),
  w('2026-11-10', 'workout_b', [['squat', 112.5, 'reduce'], ['deadlift', 115, 'keep']]),
  w('2026-11-05', 'workout_a', [['squat', 110, 'increase']]),
  w('2026-11-03', 'workout_b', [['squat', 107.5, 'increase']]),
]
const s = liftSeries(liftLog(history).squat)

const p: LiftPoint = {
  day: '2026-11-26',
  t: new Date(2026, 10, 26).getTime(),
  weightKg: 102.5,
  setsDone: 4,
  setsTotal: 5,
  decision: 'keep',
  drop: false,
}

test('liftLog keeps only lift entries, oldest first, per lift', () => {
  const log = liftLog(history)
  expect(log.deadlift).toEqual({ day: ['2026-11-10'], weightKg: [115], setsDone: [4], setsTotal: [5], decision: ['keep'] })
  expect(log.barbellRow.day).toEqual([])
  expect(log.squat.day).toEqual(['2026-11-03', '2026-11-05', '2026-11-10', '2026-11-24', '2026-11-26'])
})

test('liftSeries sorts oldest first and marks drops', () => {
  // squat days: 11-03 107.5, 11-05 110, 11-10 112.5, 11-24 100, 11-26 102.5 (passed newest first)
  expect(s.map(p => p.weightKg)).toEqual([107.5, 110, 112.5, 100, 102.5])
  expect(s.map(p => p.drop)).toEqual([false, false, false, true, false])
})

test('liftSeries uses local midnight for t and skips sessions without the lift', () => {
  expect(s[0].t).toBe(new Date(2026, 10, 3).getTime())
  expect(liftSeries(liftLog(history).barbellRow)).toEqual([])
  expect(liftSeries(liftLog([]).squat)).toEqual([])
})

test('filterRange measures back from latest workout', () => {
  expect(filterRange(s, '1m', '2026-11-26').map(p => p.day)[0]).toBe('2026-11-03') // >= 2026-10-27
  expect(filterRange(s, 'all', '2026-11-26')).toHaveLength(5)
  expect(filterRange([], '3m', undefined)).toEqual([])
})

test('yAxis picks round steps', () => {
  expect(yAxis([100, 112.5])).toEqual({ domain: [100, 115], ticks: [100, 105, 110, 115] })
  expect(yAxis([20, 115])).toEqual({ domain: [0, 150], ticks: [0, 50, 100, 150] })
  expect(yAxis([60, 60]).ticks.length).toBeGreaterThanOrEqual(3)
  expect(yAxis([60, 60])).toEqual({ domain: [57.5, 62.5], ticks: [57.5, 60, 62.5] })
  expect(yAxis([61, 61]).ticks).toEqual([60, 62.5, 65])
  expect(yAxis([100, 101]).ticks).toEqual([100, 102.5, 105])
})
test('yAxis never exceeds 4 ticks after rounding outwards', () => {
  expect(yAxis([102.5, 117.5])).toEqual({ domain: [100, 120], ticks: [100, 110, 120] })
  for (const v of [[105, 135], [25, 85], [0, 500], [20, 115], [47.5, 52.5], [37.5, 142.5]]) {
    const n = yAxis(v).ticks.length
    expect(n, String(v)).toBeGreaterThanOrEqual(3)
    expect(n, String(v)).toBeLessThanOrEqual(4)
  }
})

test('xDomain stretches a single point over one day', () => {
  expect(xDomain([p])[1] - xDomain([p])[0]).toBe(86_400_000)
})
