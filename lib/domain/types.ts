import type { AssistanceId, Decision, MainLiftId, WorkoutType } from '@/lib/domain/catalog'

export interface LiftEntry {
  liftId: MainLiftId
  weightKg: number
  setsDone: number
  setsTotal: number
  decision: Decision
}

export interface AssistanceEntry {
  exerciseId: AssistanceId
  setsDone: number
  setsTotal: number
}

export interface WorkoutRecord {
  id: string
  /** Local calendar date, YYYY-MM-DD. */
  day: string
  type: WorkoutType
  createdAt: string
  garminActivityId?: string | null
  lifts: LiftEntry[]
  assistance: AssistanceEntry[]
}

export interface Plan {
  type: WorkoutType
  weights: Record<MainLiftId, number>
}
