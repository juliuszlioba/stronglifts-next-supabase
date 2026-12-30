import { expect, test } from 'vitest'
import { toDraft, toWorkoutRecord } from '@/lib/data/mappers'
import { createDraft } from '@/lib/domain/draft'

test('toWorkoutRecord orders by catalog and coerces numerics', () => {
  const rec = toWorkoutRecord({ id: 'w', day: '2026-11-26', workout_type: 'workout_b', created_at: 't', garmin_activity_id: '123',
    workout_exercises: [
      { exercise_id: 'planks', weight_kg: null, sets_done: 2, sets_total: 3, decision: null },
      { exercise_id: 'deadlift', weight_kg: '115.00' as unknown as number, sets_done: 0, sets_total: 1, decision: 'keep' },
      { exercise_id: 'squat', weight_kg: 102.5, sets_done: 4, sets_total: 5, decision: 'keep' } ] })
  expect(rec.garminActivityId).toBe('123')
  expect(rec.lifts.map(l => l.liftId)).toEqual(['squat', 'deadlift'])
  expect(rec.lifts[1].weightKg).toBe(115)
  expect(rec.assistance).toEqual([{ exerciseId: 'planks', setsDone: 2, setsTotal: 3 }])
})

test('toWorkoutRecord maps top-level fields and defaults a null lift decision to keep', () => {
  const rec = toWorkoutRecord({ id: 'w', day: '2026-11-26', workout_type: 'workout_a', created_at: 't', garmin_activity_id: null,
    workout_exercises: [
      { exercise_id: 'benchPress', weight_kg: 47.5, sets_done: 5, sets_total: 5, decision: null } ] })
  expect(rec).toEqual({ id: 'w', day: '2026-11-26', type: 'workout_a', createdAt: 't', garminActivityId: null,
    lifts: [{ liftId: 'benchPress', weightKg: 47.5, setsDone: 5, setsTotal: 5, decision: 'keep' }], assistance: [] })
})

test('toDraft returns null for missing or invalid data', () => {
  expect(toDraft(null)).toBeNull(); expect(toDraft({ data: { nope: 1 } })).toBeNull()
})

test('toDraft returns a valid stored draft', () => {
  const draft = createDraft({ type: 'workout_a', weights: { squat: 20, benchPress: 20, barbellRow: 20, overheadPress: 20, deadlift: 20 } }, 'id-1', 1000)
  expect(toDraft({ data: JSON.parse(JSON.stringify(draft)) })).toEqual(draft)
})
