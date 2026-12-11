import {
  MAIN_LIFTS,
  MAX_WEIGHT_KG,
  START_WEIGHT_KG,
  type Decision,
  type MainLift,
  type MainLiftId,
} from '@/lib/domain/catalog'
import type { LiftEntry, Plan, WorkoutRecord } from '@/lib/domain/types'

// Every `history` argument is sorted newest first.

export function clampWeight(kg: number): number {
  if (!Number.isFinite(kg)) return 0
  return Math.min(MAX_WEIGHT_KG, Math.max(0, kg))
}

export function nextWeight(
  entry: Pick<LiftEntry, 'weightKg' | 'decision'>,
  lift: MainLift,
): number {
  const delta =
    entry.decision === 'increase' ? lift.incrementKg
    : entry.decision === 'reduce' ? -lift.incrementKg
    : 0
  return clampWeight(entry.weightKg + delta)
}

export function lastEntry(history: WorkoutRecord[], liftId: MainLiftId): LiftEntry | undefined {
  for (const workout of history) {
    const entry = workout.lifts.find(l => l.liftId === liftId)
    if (entry) return entry
  }
  return undefined
}

export function nextWorkoutType(history: WorkoutRecord[]): 'workout_a' | 'workout_b' {
  const last = history.find(w => w.type === 'workout_a' || w.type === 'workout_b')
  return last?.type === 'workout_a' ? 'workout_b' : 'workout_a'
}

export function computePlan(history: WorkoutRecord[]): Plan {
  const weights = {} as Record<MainLiftId, number>
  for (const lift of MAIN_LIFTS) {
    const entry = lastEntry(history, lift.id)
    weights[lift.id] = entry ? nextWeight(entry, lift) : START_WEIGHT_KG
  }
  return { type: nextWorkoutType(history), weights }
}

/**
 * The fewest workouts (still newest first) that give the same plan as `history`, and still do
 * after its newest workout is edited or removed: the newest one, then the latest earlier workout
 * for each lift and the latest earlier A/B workout, which is all `computePlan` looks at.
 */
export function planHistory(history: WorkoutRecord[]): WorkoutRecord[] {
  const [newest, ...rest] = history
  if (!newest) return []
  const keep = new Set<WorkoutRecord>()
  for (const lift of MAIN_LIFTS) {
    const w = rest.find(w => w.lifts.some(l => l.liftId === lift.id))
    if (w) keep.add(w)
  }
  const ab = rest.find(w => w.type === 'workout_a' || w.type === 'workout_b')
  if (ab) keep.add(ab)
  return [newest, ...rest.filter(w => keep.has(w))]
}

export function defaultDecision(setsDone: number, setsTotal: number): Decision {
  return setsTotal > 0 && setsDone >= setsTotal ? 'increase' : 'keep'
}
