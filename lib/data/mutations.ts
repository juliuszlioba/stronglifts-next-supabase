import type { Json } from '@/lib/database.types'
import type { Draft, SavePayload } from '@/lib/domain/draft'
import { createClient } from '@/lib/supabase/client'

// Browser-only writes. The client is created per call so importing this module
// during SSR never touches browser APIs. createBrowserClient memoises its
// singleton, so this is cheap.

/** Upserts the caller's draft; `user_id` defaults to auth.uid() and is the conflict key. */
export async function pushDraft(draft: Draft): Promise<void> {
  const supabase = createClient()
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
