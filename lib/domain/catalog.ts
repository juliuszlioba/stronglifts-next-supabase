export type WorkoutType = 'workout_a' | 'workout_b' | 'workout_c'
export type MainLiftId = 'squat' | 'benchPress' | 'barbellRow' | 'overheadPress' | 'deadlift'
export type AssistanceId = 'pullup' | 'hangingKneeRaises' | 'barbellCurl' | 'planks'
export type ExerciseId = MainLiftId | AssistanceId
export type Decision = 'increase' | 'keep' | 'reduce'

export interface MainLift {
  id: MainLiftId
  name: string
  short: string
  sets: number
  reps: number
  incrementKg: number
  workouts: WorkoutType[]
  url: string
}

export interface Assistance {
  id: AssistanceId
  name: string
  sets: number
  reps: number
  workouts: WorkoutType[]
  url: string
}

export const MAX_WEIGHT_KG = 500
export const BAR_WEIGHT_KG = 20
export const START_WEIGHT_KG = 20
export const WEIGHT_STEPS = [-5, -2.5, 2.5, 5] as const

export const WORKOUT_TYPES: readonly WorkoutType[] = ['workout_a', 'workout_b', 'workout_c']

export const WORKOUT_TYPE_LABEL: Record<WorkoutType, string> = {
  workout_a: 'Workout A',
  workout_b: 'Workout B',
  workout_c: 'Custom',
}

// Display order everywhere (spec §5).
export const MAIN_LIFTS: readonly MainLift[] = [
  { id: 'squat', name: 'Squat', short: 'SQ', sets: 5, reps: 5, incrementKg: 2.5, workouts: ['workout_a', 'workout_b', 'workout_c'], url: 'https://stronglifts.com/squat/' },
  { id: 'benchPress', name: 'Bench Press', short: 'BP', sets: 5, reps: 5, incrementKg: 2.5, workouts: ['workout_a', 'workout_c'], url: 'https://stronglifts.com/bench-press/' },
  { id: 'barbellRow', name: 'Barbell Row', short: 'BR', sets: 5, reps: 5, incrementKg: 2.5, workouts: ['workout_a', 'workout_c'], url: 'https://stronglifts.com/barbell-row/' },
  { id: 'overheadPress', name: 'Overhead Press', short: 'OP', sets: 5, reps: 5, incrementKg: 2.5, workouts: ['workout_b', 'workout_c'], url: 'https://stronglifts.com/overhead-press/' },
  { id: 'deadlift', name: 'Deadlift', short: 'DL', sets: 1, reps: 5, incrementKg: 5, workouts: ['workout_b', 'workout_c'], url: 'https://stronglifts.com/deadlift/' },
]

export const ASSISTANCE: readonly Assistance[] = [
  { id: 'pullup', name: 'Pullup', sets: 3, reps: 8, workouts: ['workout_a', 'workout_c'], url: 'https://stronglifts.com/pullup/' },
  { id: 'hangingKneeRaises', name: 'Hanging Knee Raises', sets: 3, reps: 8, workouts: ['workout_a', 'workout_c'], url: 'https://www.muscleandstrength.com/exercises/hanging-knee-raise.html' },
  { id: 'barbellCurl', name: 'Barbell Curl', sets: 3, reps: 8, workouts: ['workout_b', 'workout_c'], url: 'https://www.muscleandstrength.com/exercises/standing-barbell-curl.html' },
  { id: 'planks', name: 'Planks', sets: 3, reps: 8, workouts: ['workout_b', 'workout_c'], url: 'https://www.muscleandstrength.com/exercises/hover.html' },
]

export function getMainLift(id: MainLiftId): MainLift {
  const lift = MAIN_LIFTS.find(l => l.id === id)
  if (!lift) throw new Error(`Unknown main lift: ${id}`)
  return lift
}

export function liftsFor(type: WorkoutType): MainLift[] {
  return MAIN_LIFTS.filter(l => l.workouts.includes(type))
}

export function assistanceFor(type: WorkoutType): Assistance[] {
  return ASSISTANCE.filter(a => a.workouts.includes(type))
}
