import { HISTORY_PAGE_SIZE, WORKOUT_COLUMNS, toWorkoutRecord } from '@/lib/data/mappers'
import { monthStart } from '@/lib/domain/calendar'
import type { WorkoutRecord } from '@/lib/domain/types'
import { createClient } from '@/lib/supabase/client'

// Browser-only read, like the writes in mutations.ts.

/**
 * The next page of history: the workouts just older than `after` (the last row shown), newest
 * first. Paging from a row rather than an offset means a deleted or added workout never makes a
 * page skip or repeat a row.
 */
export async function fetchHistoryPage(after: Pick<WorkoutRecord, 'day' | 'createdAt'>): Promise<WorkoutRecord[]> {
  const { data, error } = await createClient()
    .from('workouts')
    .select(WORKOUT_COLUMNS)
    .or(`day.lt.${after.day},and(day.eq.${after.day},created_at.lt."${after.createdAt}")`)
    .order('day', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(HISTORY_PAGE_SIZE)
  if (error) throw error
  return data.map(toWorkoutRecord)
}

/** One calendar month, independent of how far the list has paged. */
export async function fetchHistoryMonth(start: string): Promise<WorkoutRecord[]> {
  const { data, error } = await createClient()
    .from('workouts')
    .select(WORKOUT_COLUMNS)
    .gte('day', start)
    .lt('day', monthStart(start, 1))
    .order('day', { ascending: false })
    .order('created_at', { ascending: false })
  if (error) throw error
  return data.map(toWorkoutRecord)
}
