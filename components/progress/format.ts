import { localDay } from '@/lib/domain/calendar'
import { WORKOUT_TYPE_LABEL, type WorkoutType } from '@/lib/domain/catalog'

/** "2026-11-26" → "Thu, Nov 26", read as a local calendar date. */
export function shortDay(day: string): string {
  return localDay(day).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })
}

export function workoutDescription({ type, day }: { type: WorkoutType; day: string }) {
  const date = localDay(day).toLocaleDateString('en-US', { dateStyle: 'full' })
  return `${WORKOUT_TYPE_LABEL[type]} · ${date}`
}
