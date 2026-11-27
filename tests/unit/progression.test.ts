import { expect, test } from 'vitest'
import {
  assistanceFor,
  getMainLift,
  liftsFor,
  MAIN_LIFTS,
  type MainLiftId,
  type WorkoutType,
} from '@/lib/domain/catalog'
import type { LiftEntry, WorkoutRecord } from '@/lib/domain/types'
import {
  computePlan,
  defaultDecision,
  nextWeight,
  nextWorkoutType,
} from '@/lib/domain/progression'

type LiftSpec = [MainLiftId, number, LiftEntry['decision']]

function w(day: string, type: WorkoutType, lifts: LiftSpec[]): WorkoutRecord {
  return {
    id: `${day}-${type}`,
    day,
    type,
    createdAt: `${day}T08:00:00.000Z`,
    lifts: lifts.map(([liftId, weightKg, decision]) => {
      const sets = getMainLift(liftId).sets
      return {
        liftId,
        weightKg,
        setsDone: decision === 'increase' ? sets : sets - 1,
        setsTotal: sets,
        decision,
      }
    }),
    assistance: [],
  }
}

// Newest first.
const history: WorkoutRecord[] = [
  w('2026-11-26', 'workout_b', [
    ['squat', 102.5, 'keep'],
    ['overheadPress', 35, 'increase'],
    ['deadlift', 115, 'keep'],
  ]),
  w('2026-11-24', 'workout_a', [
    ['squat', 100, 'increase'],
    ['benchPress', 45, 'increase'],
    ['barbellRow', 50, 'increase'],
  ]),
]

test('catalog order and values', () => {
  expect(MAIN_LIFTS.map(l => l.short)).toEqual(['SQ','BP','BR','OP','DL'])
  expect(getMainLift('deadlift')).toMatchObject({ sets: 1, reps: 5, incrementKg: 5 })
  expect(liftsFor('workout_b').map(l => l.id)).toEqual(['squat','overheadPress','deadlift'])
  expect(assistanceFor('workout_a').map(a => a.id)).toEqual(['pullup','hangingKneeRaises'])
  expect(liftsFor('workout_c')).toHaveLength(5)
})
test('nextWeight applies decision and clamps', () => {
  const sq = getMainLift('squat'), dl = getMainLift('deadlift')
  expect(nextWeight({ weightKg: 45, decision: 'increase' }, sq)).toBe(47.5)
  expect(nextWeight({ weightKg: 115, decision: 'increase' }, dl)).toBe(120)
  expect(nextWeight({ weightKg: 102.5, decision: 'keep' }, sq)).toBe(102.5)
  expect(nextWeight({ weightKg: 1, decision: 'reduce' }, sq)).toBe(0)
  expect(nextWeight({ weightKg: 500, decision: 'increase' }, dl)).toBe(500)
})
test('nextWorkoutType alternates A/B and skips custom', () => {
  expect(nextWorkoutType([])).toBe('workout_a')
  expect(nextWorkoutType([w('2026-11-26','workout_b',[])])).toBe('workout_a')
  expect(nextWorkoutType([w('2026-11-27','workout_c',[]), w('2026-11-26','workout_a',[])])).toBe('workout_b')
})
test('computePlan uses each lift’s own last session', () => {
  // newest first: B on 11-26 (SQ 102.5 keep, OP 35 increase, DL 115 keep), A on 11-24 (SQ 100, BP 45, BR 50 all increase)
  expect(computePlan(history)).toEqual({ type: 'workout_a', weights:
    { squat: 102.5, benchPress: 47.5, barbellRow: 52.5, overheadPress: 37.5, deadlift: 115 } })
})
test('computePlan on empty history starts at the bar', () => {
  expect(computePlan([])).toEqual({ type: 'workout_a', weights:
    { squat: 20, benchPress: 20, barbellRow: 20, overheadPress: 20, deadlift: 20 } })
})
test('defaultDecision', () => {
  expect(defaultDecision(5,5)).toBe('increase')
  expect(defaultDecision(4,5)).toBe('keep')
  expect(defaultDecision(0,1)).toBe('keep')
})
