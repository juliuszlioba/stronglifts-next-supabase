import { WORKOUT_TYPE_LABEL, type WorkoutType } from '@/lib/domain/catalog'

function localDay(day: string) {
  const [y, m, d] = day.split('-').map(Number)
  return new Date(y, m - 1, d)
}

/** "2026-11-26" → "Thu, Nov 26", read as a local calendar date. */
export function shortDay(day: string): string {
  return localDay(day).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })
}

export function workoutDescription({ type, day }: { type: WorkoutType; day: string }) {
  const date = localDay(day).toLocaleDateString('en-US', { dateStyle: 'full' })
  return `${WORKOUT_TYPE_LABEL[type]} · ${date}`
}
