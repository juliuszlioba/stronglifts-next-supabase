import 'server-only'

import { toDraft, toWorkoutRecord } from '@/lib/data/mappers'
import type { Draft } from '@/lib/domain/draft'
import type { WorkoutRecord } from '@/lib/domain/types'
import { createClient } from '@/lib/supabase/server'

// Per-user data that must be fresh: never wrap these in 'use cache'.
// Both read cookies(), so callers must render inside <Suspense>.

/** Every workout of the signed-in user, newest first. RLS scopes rows to the user. */
export async function getHistory(): Promise<WorkoutRecord[]> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('workouts')
    .select('*, workout_exercises(*)')
    .order('day', { ascending: false })
    .order('created_at', { ascending: false })
  if (error) throw error
  return data.map(toWorkoutRecord)
}

/** The user's server-side draft, or null when there is no row or it doesn't parse. */
export async function getServerDraft(): Promise<Draft | null> {
  const supabase = await createClient()
  const { data, error } = await supabase.from('drafts').select('data').maybeSingle()
  if (error) throw error
  return toDraft(data)
}
