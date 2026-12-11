import 'server-only'

import { HISTORY_PAGE_SIZE, WORKOUT_COLUMNS, toDraft, toWorkoutRecord } from '@/lib/data/mappers'
import { liftLog, type LiftLog } from '@/lib/domain/chart'
import type { Draft } from '@/lib/domain/draft'
import { planHistory } from '@/lib/domain/progression'
import type { WorkoutRecord } from '@/lib/domain/types'
import { createClient } from '@/lib/supabase/server'

// Per-user data that must be fresh: never wrap these in 'use cache'.
// Both read cookies(), so callers must render inside <Suspense>.

/** Every workout of the signed-in user, newest first. RLS scopes rows to the user. */
export async function getHistory(): Promise<WorkoutRecord[]> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('workouts')
    .select(WORKOUT_COLUMNS)
    .order('day', { ascending: false })
    .order('created_at', { ascending: false })
  if (error) throw error
  return data.map(toWorkoutRecord)
}

/** What the Progress page sends to the browser: a bounded slice of the history, never all of it. */
export interface ProgressData {
  /** The newest workouts, newest first: the first page of the history table. */
  recent: WorkoutRecord[]
  /** How many workouts there are in all. */
  total: number
  /** Enough workouts to plan the next one, also after the newest is edited or removed. */
  plan: WorkoutRecord[]
  /** Every session's main lift entries, for the charts. */
  lifts: LiftLog
}

export async function getProgress(): Promise<ProgressData> {
  const history = await getHistory()
  return {
    recent: history.slice(0, HISTORY_PAGE_SIZE),
    total: history.length,
    plan: planHistory(history),
    lifts: liftLog(history),
  }
}

/** The user's server-side draft, or null when there is no row or it doesn't parse. */
export async function getServerDraft(): Promise<Draft | null> {
  const supabase = await createClient()
  const { data, error } = await supabase.from('drafts').select('data').maybeSingle()
  if (error) throw error
  return toDraft(data)
}
