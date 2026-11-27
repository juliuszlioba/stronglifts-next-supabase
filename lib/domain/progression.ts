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

export function defaultDecision(setsDone: number, setsTotal: number): Decision {
  return setsTotal > 0 && setsDone >= setsTotal ? 'increase' : 'keep'
}
