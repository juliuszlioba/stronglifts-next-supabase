import type { Json } from '@/lib/database.types'
import type { Draft, SaveExercise, SavePayload } from '@/lib/domain/draft'
import { createClient } from '@/lib/supabase/client'

// Browser-only writes. The client is created per call so importing this module
// during SSR never touches browser APIs. createBrowserClient memoises its
// singleton, so this is cheap.

/**
 * Upserts the caller's draft; `user_id` defaults to auth.uid() and is the conflict key.
 * Skips the upsert when the draft's workout is already saved, so a late push can't bring
 * back a draft that the save RPC just deleted.
 */
export async function pushDraft(draft: Draft): Promise<void> {
  const supabase = createClient()
  const { count, error: savedError } = await supabase
    .from('workouts')
    .select('id', { count: 'exact', head: true })
    .eq('id', draft.workoutId)
  if (savedError) throw savedError
  if ((count ?? 0) > 0) return
  const { error } = await supabase
    .from('drafts')
    .upsert({ data: draft as unknown as NonNullable<Json>, updated_at: new Date(draft.updatedAt).toISOString() })
  if (error) throw error
}

/** Deletes the caller's draft. RLS limits the delete to their own row. */
export async function deleteDraft(): Promise<void> {
  const supabase = createClient()
  const { error } = await supabase.from('drafts').delete().not('user_id', 'is', null)
  if (error) throw error
}

/** Atomic, idempotent save; also clears the caller's draft server-side. */
export async function saveWorkout(payload: SavePayload): Promise<void> {
  const supabase = createClient()
  const { error } = await supabase.rpc('save_workout', { ...payload, p_exercises: payload.p_exercises as unknown as Json })
  if (error) throw error
}

/** True when the caller already has a saved workout with this id (a save whose response was lost). */
export async function workoutExists(id: string): Promise<boolean> {
  const supabase = createClient()
  const { count, error } = await supabase.from('workouts').select('id', { count: 'exact', head: true }).eq('id', id)
  if (error) throw error
  return (count ?? 0) > 0
}

/** Replaces the exercises of the caller's latest workout. The RPC refuses any other workout. */
export async function updateLastWorkout(id: string, exercises: SaveExercise[]): Promise<void> {
  const supabase = createClient()
  const { error } = await supabase.rpc('update_last_workout', { p_id: id, p_exercises: exercises as unknown as Json })
  if (error) throw error
}

/** Deletes the caller's latest workout. The RPC refuses any other workout. */
export async function deleteLastWorkout(id: string): Promise<void> {
  const supabase = createClient()
  const { error } = await supabase.rpc('delete_last_workout', { p_id: id })
  if (error) throw error
}
