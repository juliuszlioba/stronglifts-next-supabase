import type { Database } from '@/lib/database.types'
import { ASSISTANCE, MAIN_LIFTS, type Decision, type WorkoutType } from '@/lib/domain/catalog'
import { parseDraft, type Draft } from '@/lib/domain/draft'
import type { AssistanceEntry, LiftEntry, WorkoutRecord } from '@/lib/domain/types'

type Tables = Database['public']['Tables']

export type WorkoutRow = Tables['workouts']['Row'] & {
  workout_exercises: Tables['workout_exercises']['Row'][]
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
    lifts,
    assistance,
  }
}

export function toDraft(row: { data: unknown } | null): Draft | null {
  return row ? parseDraft(row.data) : null
}
