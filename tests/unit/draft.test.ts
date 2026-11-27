import { expect, test } from 'vitest'
import type { Plan } from '@/lib/domain/types'
import {
  createDraft,
  differsFromPlan,
  draftReducer,
  isInProgress,
  parseDraft,
  recordToExercises,
  resolveDraft,
  summaryItems,
  toLocalDay,
  toSavePayload,
  visibleExercises,
  type Draft,
  type DraftAction,
} from '@/lib/domain/draft'

const plan: Plan = { type: 'workout_a', weights: { squat: 102.5, benchPress: 47.5, barbellRow: 52.5, overheadPress: 37.5, deadlift: 115 } }
const d0 = createDraft(plan, 'id-1', 1000)

test('createDraft', () => {
  expect(d0.lifts.squat).toEqual({ weightKg: 102.5, done: [false,false,false,false,false], decision: null, edited: false })
  expect(d0.lifts.deadlift.done).toHaveLength(1)
  expect(d0.assistance.pullup).toHaveLength(3)
  expect(isInProgress(d0)).toBe(false)
})
test('setWeight clamps and marks edited', () => {
  const d = draftReducer(d0, { kind: 'setWeight', liftId: 'squat', weightKg: 600 }, 2000)
  expect(d.lifts.squat).toMatchObject({ weightKg: 500, edited: true }); expect(d.updatedAt).toBe(2000)
  expect(differsFromPlan(d, plan)).toBe(true); expect(differsFromPlan(d0, plan)).toBe(false)
})
test('toggleAllSets fills then clears', () => {
  const full = draftReducer(d0, { kind: 'toggleAllSets', liftId: 'squat' }, 1)
  expect(full.lifts.squat.done.every(Boolean)).toBe(true)
  expect(draftReducer(full, { kind: 'toggleAllSets', liftId: 'squat' }, 2).lifts.squat.done.some(Boolean)).toBe(false)
})
test('summary defaults and overrides', () => {
  let d = draftReducer(d0, { kind: 'toggleAllSets', liftId: 'squat' }, 1)
  d = draftReducer(d, { kind: 'toggleSet', exerciseId: 'benchPress', index: 0 }, 2)
  expect(summaryItems(d).filter(i => i.kind==='lift').map(i => i.decision)).toEqual(['increase','keep','keep'])
  d = draftReducer(d, { kind: 'setDecision', liftId: 'squat', decision: 'reduce' }, 3)
  expect(summaryItems(d)[0]).toMatchObject({ liftId: 'squat', decision: 'reduce', setsDone: 5, setsTotal: 5 })
})
test('toSavePayload excludes hidden exercises', () => {        // Review Focus 4
  let d = draftReducer(d0, { kind: 'setShowAssistance', show: true }, 1)
  d = draftReducer(d, { kind: 'toggleSet', exerciseId: 'pullup', index: 0 }, 2)
  d = draftReducer(d, { kind: 'toggleSet', exerciseId: 'overheadPress', index: 0 }, 3) // not in A
  d = draftReducer(d, { kind: 'setShowAssistance', show: false }, 4)
  const p = toSavePayload(d, '2026-11-27')
  expect(p).toMatchObject({ p_id: 'id-1', p_day: '2026-11-27', p_type: 'workout_a' })
  expect(p.p_exercises.map(e => e.exercise_id)).toEqual(['squat','benchPress','barbellRow'])
  expect(p.p_exercises[0]).toEqual({ exercise_id: 'squat', weight_kg: 102.5, sets_done: 0, sets_total: 5, decision: 'keep' })
})
test('switching type keeps ticks', () => {
  let d = draftReducer(d0, { kind: 'toggleSet', exerciseId: 'squat', index: 2 }, 1)
  d = draftReducer(draftReducer(d, { kind: 'setType', type: 'workout_b' }, 2), { kind: 'setType', type: 'workout_a' }, 3)
  expect(d.lifts.squat.done[2]).toBe(true)
})
test('parseDraft rejects garbage', () => {                       // Review Focus 3
  expect(parseDraft(null)).toBeNull(); expect(parseDraft('x')).toBeNull()
  expect(parseDraft({ ...d0, version: 0 })).toBeNull()
  expect(parseDraft({ ...d0, lifts: {} })).toBeNull()
  expect(parseDraft(JSON.parse(JSON.stringify(d0)))).toEqual(d0)
})
test('resolveDraft: newer wins, unpushed local never loses', () => {  // Review Focus 3
  const older = { ...d0, updatedAt: 1 }, newer = { ...d0, updatedAt: 9 }
  expect(resolveDraft(older, newer, false)).toEqual({ draft: newer, push: false })
  expect(resolveDraft(older, newer, true)).toEqual({ draft: older, push: true })
  expect(resolveDraft(newer, older, false)).toEqual({ draft: newer, push: true })
  expect(resolveDraft(null, newer, false)).toEqual({ draft: newer, push: false })
  expect(resolveDraft(newer, null, true)).toEqual({ draft: newer, push: true })
  expect(resolveDraft(newer, null, false)).toEqual({ draft: null, push: false }) // server deleted it (saved/discarded elsewhere)
})
test('toLocalDay uses local calendar date', () => {               // Review Focus 1 (TZ=Pacific/Auckland)
  expect(toLocalDay(new Date(2026, 10, 27, 23, 30))).toBe('2026-11-27')
  expect(toLocalDay(new Date(2026, 10, 28, 0, 15))).toBe('2026-11-28')
})

// --- Extra coverage beyond the plan's table ---

test('the suite runs far from UTC', () => {
  // The toLocalDay test only proves something when TZ is not UTC.
  expect(new Date(2026, 10, 27, 23, 30).getTimezoneOffset()).not.toBe(0)
})

function deepFreeze<T>(value: T): T {
  if (value && typeof value === 'object') {
    for (const v of Object.values(value)) deepFreeze(v)
    Object.freeze(value)
  }
  return value
}

test('draftReducer never mutates its input', () => {
  const base = draftReducer(d0, { kind: 'setShowAssistance', show: true }, 1)
  const snapshot = structuredClone(base)
  deepFreeze(base)
  const actions: DraftAction[] = [
    { kind: 'setType', type: 'workout_b' },
    { kind: 'setShowAssistance', show: false },
    { kind: 'setWeight', liftId: 'squat', weightKg: 110 },
    { kind: 'toggleSet', exerciseId: 'squat', index: 0 },
    { kind: 'toggleSet', exerciseId: 'pullup', index: 1 },
    { kind: 'toggleAllSets', liftId: 'deadlift' },
    { kind: 'setDecision', liftId: 'benchPress', decision: 'increase' },
  ]
  for (const action of actions) {
    const next = draftReducer(base, action, 5)
    expect(next).not.toBe(base)
    expect(next.updatedAt).toBe(5)
  }
  expect(base).toEqual(snapshot)
})

test('toggleSet ignores out-of-range indexes', () => {
  const d = draftReducer(d0, { kind: 'toggleSet', exerciseId: 'deadlift', index: 3 }, 2)
  expect(d.lifts.deadlift.done).toEqual([false])
  expect(d.updatedAt).toBe(2)
})

test('isInProgress counts assistance ticks', () => {
  expect(isInProgress(draftReducer(d0, { kind: 'toggleSet', exerciseId: 'planks', index: 0 }, 1))).toBe(true)
})

test('differsFromPlan compares the type', () => {
  expect(differsFromPlan(draftReducer(d0, { kind: 'setType', type: 'workout_c' }, 1), plan)).toBe(true)
})

test('visibleExercises follows type and the assistance toggle', () => {
  const b = draftReducer(d0, { kind: 'setType', type: 'workout_b' }, 1)
  expect(visibleExercises(b).lifts.map(l => l.id)).toEqual(['squat', 'overheadPress', 'deadlift'])
  expect(visibleExercises(b).assistance).toEqual([])
  const shown = draftReducer(b, { kind: 'setShowAssistance', show: true }, 2)
  expect(visibleExercises(shown).assistance.map(a => a.id)).toEqual(['barbellCurl', 'planks'])
})

test('toSavePayload includes ticked visible assistance with null weight and decision', () => {
  let d = draftReducer(d0, { kind: 'setShowAssistance', show: true }, 1)
  d = draftReducer(d, { kind: 'toggleSet', exerciseId: 'pullup', index: 0 }, 2)
  const p = toSavePayload(d, '2026-11-27')
  expect(p.p_exercises.map(e => e.exercise_id)).toEqual(['squat', 'benchPress', 'barbellRow', 'pullup'])
  expect(p.p_exercises[3]).toEqual({ exercise_id: 'pullup', weight_kg: null, sets_done: 1, sets_total: 3, decision: null })
})

test('parseDraft rejects every malformed field and never throws', () => {
  const good: Draft = JSON.parse(JSON.stringify(d0))
  const bad: unknown[] = [
    undefined, 42, [], {},
    { ...good, workoutId: '' },
    { ...good, workoutId: 7 },
    { ...good, type: 'workout_d' },
    { ...good, showAssistance: 'yes' },
    { ...good, updatedAt: 'now' },
    { ...good, updatedAt: Number.NaN },
    { ...good, lifts: null },
    { ...good, lifts: { ...good.lifts, deadlift: undefined } },
    { ...good, lifts: { ...good.lifts, squat: { ...good.lifts.squat, done: [false, false] } } },
    { ...good, lifts: { ...good.lifts, squat: { ...good.lifts.squat, done: [0, 0, 0, 0, 0] } } },
    { ...good, lifts: { ...good.lifts, squat: { ...good.lifts.squat, weightKg: '100' } } },
    { ...good, lifts: { ...good.lifts, squat: { ...good.lifts.squat, weightKg: 501 } } },
    { ...good, lifts: { ...good.lifts, squat: { ...good.lifts.squat, decision: 'same' } } },
    { ...good, lifts: { ...good.lifts, squat: { ...good.lifts.squat, edited: 1 } } },
    { ...good, assistance: {} },
    { ...good, assistance: { ...good.assistance, planks: [false, false, false, false] } },
    { ...good, assistance: { ...good.assistance, planks: 'x' } },
  ]
  for (const raw of bad) expect(parseDraft(raw)).toBeNull()

  const hostile = new Proxy({}, { get() { throw new Error('boom') }, has() { throw new Error('boom') } })
  expect(parseDraft(hostile)).toBeNull()
})

test('parseDraft keeps a valid decision override and drops unknown keys', () => {
  const withOverride = draftReducer(d0, { kind: 'setDecision', liftId: 'squat', decision: 'reduce' }, 3)
  const raw = { ...JSON.parse(JSON.stringify(withOverride)), extra: 'ignored' }
  expect(parseDraft(raw)).toEqual(withOverride)
})

test('resolveDraft with nothing on either side', () => {
  expect(resolveDraft(null, null, false)).toEqual({ draft: null, push: false })
  expect(resolveDraft(null, null, true)).toEqual({ draft: null, push: false })
})

const prev: Plan = { type: 'workout_b', weights: { squat: 100, benchPress: 45, barbellRow: 50, overheadPress: 35, deadlift: 110 } }
test('rebase follows the new plan but keeps hand-set weights', () => {
  const edited = draftReducer(d0, { kind: 'setWeight', liftId: 'benchPress', weightKg: 60 }, 2000)
  const d = draftReducer(edited, { kind: 'rebase', from: plan, to: prev }, 3000)
  expect(d.type).toBe('workout_b')
  expect(d.lifts.squat.weightKg).toBe(100)
  expect(d.lifts.benchPress.weightKg).toBe(60)
  expect(d.updatedAt).toBe(3000)
})
test('rebase keeps a type the user picked, and the type of a workout in progress', () => {
  const picked = draftReducer(d0, { kind: 'setType', type: 'workout_c' }, 2000)
  expect(draftReducer(picked, { kind: 'rebase', from: plan, to: prev }, 3000).type).toBe('workout_c')
  const ticked = draftReducer(d0, { kind: 'toggleSet', exerciseId: 'squat', index: 0 }, 2000)
  const d = draftReducer(ticked, { kind: 'rebase', from: plan, to: prev }, 3000)
  expect(d.type).toBe('workout_a')
  expect(d.lifts.squat).toMatchObject({ weightKg: 100, done: [true, false, false, false, false] })
})
test('recordToExercises drops assistance with no sets', () => {
  expect(
    recordToExercises({
      lifts: [{ liftId: 'squat', weightKg: 105, setsDone: 4, setsTotal: 5, decision: 'keep' }],
      assistance: [
        { exerciseId: 'pullup', setsDone: 2, setsTotal: 3 },
        { exerciseId: 'hangingKneeRaises', setsDone: 0, setsTotal: 3 },
      ],
    }),
  ).toEqual([
    { exercise_id: 'squat', weight_kg: 105, sets_done: 4, sets_total: 5, decision: 'keep' },
    { exercise_id: 'pullup', weight_kg: null, sets_done: 2, sets_total: 3, decision: null },
  ])
})
