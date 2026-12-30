import type { Database } from '@/lib/database.types'
import { ASSISTANCE, MAIN_LIFTS, type Decision, type WorkoutType } from '@/lib/domain/catalog'
import { parseDraft, type Draft } from '@/lib/domain/draft'
import type { AssistanceEntry, LiftEntry, WorkoutRecord } from '@/lib/domain/types'

type Tables = Database['public']['Tables']

/** The columns a WorkoutRecord is built from; select with this so no other column is fetched. */
export const WORKOUT_COLUMNS =
  'id, day, workout_type, created_at, garmin_activity_id, workout_exercises(exercise_id, weight_kg, sets_done, sets_total, decision)'

/** History rows sent to the browser at once, and per "Load more". */
export const HISTORY_PAGE_SIZE = 20

type ExerciseRow = Tables['workout_exercises']['Row']

export type WorkoutRow = Pick<Tables['workouts']['Row'], 'id' | 'day' | 'workout_type' | 'created_at' | 'garmin_activity_id'> & {
  workout_exercises: Pick<ExerciseRow, 'exercise_id' | 'weight_kg' | 'sets_done' | 'sets_total' | 'decision'>[]
}

/** Lifts and assistance come out in catalog order; unknown exercise ids are dropped. */
export function toWorkoutRecord(row: WorkoutRow): WorkoutRecord {
  const byId = new Map(row.workout_exercises.map(e => [e.exercise_id, e]))

  const lifts: LiftEntry[] = []
  for (const lift of MAIN_LIFTS) {
    const e = byId.get(lift.id)
    if (!e) continue
    lifts.push({
      liftId: lift.id,
      weightKg: Number(e.weight_kg),
      setsDone: e.sets_done,
      setsTotal: e.sets_total,
      decision: (e.decision ?? 'keep') as Decision,
    })
  }

  const assistance: AssistanceEntry[] = []
  for (const a of ASSISTANCE) {
    const e = byId.get(a.id)
    if (!e) continue
    assistance.push({ exerciseId: a.id, setsDone: e.sets_done, setsTotal: e.sets_total })
  }

  return {
    id: row.id,
    day: row.day,
    type: row.workout_type as WorkoutType,
    createdAt: row.created_at,
    garminActivityId: row.garmin_activity_id,
    lifts,
    assistance,
  }
}

export function toDraft(row: { data: unknown } | null): Draft | null {
  return row ? parseDraft(row.data) : null
}
