'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { deleteDraft, pushDraft } from '@/lib/data/mutations'
import { createDraft, draftReducer, parseDraft, resolveDraft, type Draft, type DraftAction } from '@/lib/domain/draft'
import type { Plan } from '@/lib/domain/types'
import { createClient } from '@/lib/supabase/client'

export const DRAFT_KEY = 'stronglifts:draft:v1'
export const UNPUSHED_KEY = 'stronglifts:draft:unpushed'

export const DEBOUNCE_MS = 800
/** Retry delays after consecutive failures; the last one repeats. */
export const BACKOFF_MS = [2_000, 5_000, 15_000, 30_000]

export type SyncState = 'synced' | 'pending' | 'error'

export interface DraftSync {
  /** The draft, or the computed plan as an unsaved draft when `persisted` is false. */
  draft: Draft
  /** True when a real draft exists (locally or on the server). */
  persisted: boolean
  dispatch: (action: DraftAction) => void
  /** Drops the draft locally and on the server, then refreshes server components. */
  discard: () => Promise<void>
  /**
   * Call before the save RPC: cancels pending pushes and blocks new ones until `clearAfterSave` or
   * `endSave`. Resolves once any push already in flight has settled (its error is ignored), so the
   * RPC can't land between that push's exists-check and its upsert. Await it before saving.
   *
   * Also marks a save as pending until `clearAfterSave` or `discard`: a failed save may have
   * committed with its response lost, so focus pulls are skipped and the local draft is never
   * dropped or replaced. A retry then reuses the same workout id and the idempotent RPC succeeds.
   */
  beginSave: () => Promise<void>
  /** Call when the save failed: unblocks pushes and pushes any unpushed change. The save stays pending. */
  endSave: () => void
  /** Drops the draft locally only; the save RPC already deleted the server row. Ends the pending save. */
  clearAfterSave: () => void
  syncState: SyncState
}

// localStorage can throw (private mode, blocked storage); every access is guarded.
function readLocal(): { local: Draft | null; unpushed: boolean } {
  try {
    const raw = localStorage.getItem(DRAFT_KEY)
    let local: Draft | null = null
    if (raw !== null) {
      try {
        local = parseDraft(JSON.parse(raw))
      } catch {
        local = null
      }
    }
    return { local, unpushed: localStorage.getItem(UNPUSHED_KEY) === '1' }
  } catch {
    return { local: null, unpushed: false }
  }
}

function writeLocal(draft: Draft | null, unpushed: boolean): void {
  try {
    if (draft) localStorage.setItem(DRAFT_KEY, JSON.stringify(draft))
    else localStorage.removeItem(DRAFT_KEY)
    if (unpushed) localStorage.setItem(UNPUSHED_KEY, '1')
    else localStorage.removeItem(UNPUSHED_KEY)
  } catch {
    // Storage unavailable: the in-memory state and the server push still work.
  }
}

const sameVersion = (a: Draft | null, b: Draft) => !!a && a.workoutId === b.workoutId && a.updatedAt === b.updatedAt

/**
 * After a push of `pushed` succeeds, clears the stored unpushed flag only if localStorage still
 * holds exactly that version. Another instance (a newer page) may have written a newer one.
 */
function clearStoredFlagIfCurrent(pushed: Draft): void {
  try {
    if (sameVersion(readLocal().local, pushed)) localStorage.removeItem(UNPUSHED_KEY)
  } catch {
    // Storage unavailable.
  }
}

export function useDraftSync({ serverDraft, plan }: { serverDraft: Draft | null; plan: Plan }): DraftSync {
  const router = useRouter()
  // Render the server copy first so SSR and hydration agree; localStorage is read on mount.
  const [stored, setStored] = useState<Draft | null>(serverDraft)
  const [syncState, setSyncState] = useState<SyncState>('synced')
  // Id of the unsaved fallback draft. The hook instance outlives a save (cacheComponents keeps pages
  // alive, hidden), so the id is renewed whenever the draft is dropped: a saved or discarded id is
  // never reused, or the next save would be taken as an idempotent retry and silently lost.
  const [workoutId, setWorkoutId] = useState(() => crypto.randomUUID())
  const workoutIdRef = useRef(workoutId)

  // updatedAt 0: a fallback is never stored; the first dispatch stamps it.
  const fallback = useMemo(() => createDraft(plan, workoutId, 0), [plan, workoutId])

  const draftRef = useRef<Draft | null>(serverDraft)
  const planRef = useRef(plan)
  const unpushedRef = useRef(false)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const attemptRef = useRef(0)
  const inflightRef = useRef<Promise<void> | null>(null)
  const inflightTokenRef = useRef<object | null>(null)
  const pullingRef = useRef(false)
  const mountedRef = useRef(false)
  /** True between beginSave and clearAfterSave/endSave: no pushes. */
  const savingRef = useRef(false)
  /** True from beginSave until clearAfterSave/discard, even after a failed save: keep the local draft. */
  const savePendingRef = useRef(false)
  /** Bumped whenever the draft is dropped; pulls started before a bump are ignored. */
  const generationRef = useRef(0)
  /** True while discard() waits for the server delete; pulls are ignored meanwhile. */
  const discardingRef = useRef(false)

  useEffect(() => {
    planRef.current = plan
  }, [plan])

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) clearTimeout(timerRef.current)
    timerRef.current = null
  }, [])

  /** Sets the draft in memory and localStorage. */
  const commit = useCallback((draft: Draft | null, unpushed: boolean) => {
    if (!mountedRef.current) return
    // The id about to be dropped (the old draft's, or an unsaved fallback's) may now be saved.
    if (!draft) {
      const fresh = crypto.randomUUID()
      workoutIdRef.current = fresh
      setWorkoutId(fresh)
    }
    draftRef.current = draft
    unpushedRef.current = unpushed
    writeLocal(draft, unpushed)
    setStored(draft)
  }, [])

  // `flush` and `schedule` call each other; a ref breaks the cycle.
  const flushRef = useRef<() => void>(() => {})

  const schedule = useCallback(
    (delay: number) => {
      clearTimer()
      if (!mountedRef.current) return
      timerRef.current = setTimeout(() => {
        timerRef.current = null
        flushRef.current()
      }, delay)
    },
    [clearTimer],
  )

  const flush = useCallback(() => {
    const draft = draftRef.current
    if (!mountedRef.current || savingRef.current || !draft || !unpushedRef.current) return
    // One push at a time; a change made meanwhile is pushed when this one settles.
    if (inflightRef.current) return
    clearTimer()
    const token = {}
    inflightTokenRef.current = token
    const run = (async () => {
      try {
        await pushDraft(draft)
        clearStoredFlagIfCurrent(draft)
        // A dead instance must not touch state, localStorage or timers.
        if (!mountedRef.current) return
        attemptRef.current = 0
        // Clear the in-memory flag only if no newer change happened while the push was in flight.
        if (sameVersion(draftRef.current, draft)) unpushedRef.current = false
        setSyncState(unpushedRef.current ? 'pending' : 'synced')
      } catch {
        if (!mountedRef.current || !draftRef.current) return // unmounted, discarded or saved meanwhile
        setSyncState('error')
        if (savingRef.current) return
        const delay = BACKOFF_MS[Math.min(attemptRef.current, BACKOFF_MS.length - 1)]
        attemptRef.current += 1
        schedule(delay)
        return
      } finally {
        if (inflightTokenRef.current === token) {
          inflightTokenRef.current = null
          inflightRef.current = null
        }
      }
      if (unpushedRef.current && timerRef.current === null) flushRef.current()
    })()
    // A synchronous throw has already settled and cleared the token: don't record it as in flight.
    if (inflightTokenRef.current === token) inflightRef.current = run
  }, [clearTimer, schedule])

  useEffect(() => {
    flushRef.current = flush
  }, [flush])

  /** Applies a resolveDraft result against the current local state. */
  const apply = useCallback(
    (result: { draft: Draft | null; push: boolean }) => {
      if (!mountedRef.current) return
      // A save may have committed with its response lost; the server copy is gone then. Keep ours,
      // including an unsaved fallback's id, so a retry stays idempotent.
      if (savePendingRef.current) return
      if (!result.draft) {
        commit(null, false) // saved or discarded elsewhere: drop any stale local copy
        setSyncState('synced')
        return
      }
      // Always mirror the winner into localStorage, so a server copy survives going offline.
      commit(result.draft, result.push || unpushedRef.current)
      if (result.push) {
        setSyncState(s => (s === 'error' ? s : 'pending'))
        flushRef.current()
      }
    },
    [commit],
  )

  // Lifecycle. Declared before the reconcile effect so mountedRef is set when it runs.
  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
      clearTimer()
      // No flush here: the unpushed flag in localStorage makes the next mount (or pagehide) push it.
    }
  }, [clearTimer])

  // On mount, and whenever the server copy changes (router.refresh), reconcile with localStorage.
  useEffect(() => {
    const { local, unpushed } = readLocal()
    unpushedRef.current = unpushed || unpushedRef.current
    apply(resolveDraft(local, serverDraft, unpushedRef.current))
  }, [serverDraft, apply])

  const pull = useCallback(async () => {
    if (pullingRef.current || savePendingRef.current) return
    pullingRef.current = true
    const generation = generationRef.current
    try {
      const { data, error } = await createClient().from('drafts').select('data').maybeSingle()
      if (error) return
      // The draft was dropped while the request ran: the server copy may be the one just dropped.
      if (generation !== generationRef.current || discardingRef.current || savePendingRef.current) return
      const server = parseDraft(data?.data ?? null)
      // Resolve against the state as it is now, not as it was before the fetch.
      apply(resolveDraft(draftRef.current, server, unpushedRef.current))
    } catch {
      // Offline: keep the local copy.
    } finally {
      pullingRef.current = false
    }
  }, [apply])

  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flushRef.current()
      else void pull()
    }
    const onFocus = () => void pull()
    const onFlush = () => flushRef.current()
    window.addEventListener('focus', onFocus)
    window.addEventListener('pagehide', onFlush)
    window.addEventListener('online', onFlush)
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      window.removeEventListener('focus', onFocus)
      window.removeEventListener('pagehide', onFlush)
      window.removeEventListener('online', onFlush)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [pull])

  const dispatch = useCallback(
    (action: DraftAction) => {
      const now = Date.now()
      const base = draftRef.current ?? createDraft(planRef.current, workoutIdRef.current, now)
      commit(draftReducer(base, action, now), true)
      setSyncState(s => (s === 'error' ? s : 'pending'))
      schedule(DEBOUNCE_MS)
    },
    [commit, schedule],
  )

  const dropLocal = useCallback(() => {
    generationRef.current += 1
    clearTimer()
    attemptRef.current = 0
    commit(null, false)
    setSyncState('synced')
  }, [clearTimer, commit])

  const discard = useCallback(async () => {
    const inflight = inflightRef.current
    discardingRef.current = true
    savePendingRef.current = false
    savingRef.current = false
    dropLocal()
    try {
      // A push still in flight would recreate the row after the delete.
      if (inflight) await inflight
      await deleteDraft()
    } finally {
      generationRef.current += 1
      discardingRef.current = false
    }
    router.refresh()
  }, [dropLocal, router])

  const beginSave = useCallback(async () => {
    savingRef.current = true
    savePendingRef.current = true
    clearTimer()
    attemptRef.current = 0
    const inflight = inflightRef.current
    if (inflight) await inflight.catch(() => {})
  }, [clearTimer])

  const endSave = useCallback(() => {
    savingRef.current = false
    if (unpushedRef.current) schedule(0)
  }, [schedule])

  const clearAfterSave = useCallback(() => {
    const inflight = inflightRef.current
    dropLocal()
    savingRef.current = false
    savePendingRef.current = false
    // A push that lands after the save RPC would resurrect the saved draft.
    if (inflight) void inflight.then(() => deleteDraft()).catch(() => {})
  }, [dropLocal])

  return {
    draft: stored ?? fallback,
    persisted: stored !== null,
    dispatch,
    discard,
    beginSave,
    endSave,
    clearAfterSave,
    syncState,
  }
}
