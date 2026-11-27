'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { deleteDraft, pushDraft } from '@/lib/data/mutations'
import { createDraft, draftReducer, parseDraft, resolveDraft, type Draft, type DraftAction } from '@/lib/domain/draft'
import type { Plan } from '@/lib/domain/types'
import { createClient } from '@/lib/supabase/client'

export const DRAFT_KEY = 'stronglifts:draft:v1'
export const UNPUSHED_KEY = 'stronglifts:draft:unpushed'

const DEBOUNCE_MS = 800
/** Retry delays after consecutive failures; the last one repeats. */
const BACKOFF_MS = [2_000, 5_000, 15_000, 30_000]

export type SyncState = 'synced' | 'pending' | 'error'

export interface DraftSync {
  /** The draft, or the computed plan as an unsaved draft when `persisted` is false. */
  draft: Draft
  /** True when a real draft exists (locally or on the server). */
  persisted: boolean
  dispatch: (action: DraftAction) => void
  /** Drops the draft locally and on the server, then refreshes server components. */
  discard: () => Promise<void>
  /** Drops the draft locally only; the save RPC already deleted the server row. */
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

export function useDraftSync({ serverDraft, plan }: { serverDraft: Draft | null; plan: Plan }): DraftSync {
  const router = useRouter()
  // Render the server copy first so SSR and hydration agree; localStorage is read on mount.
  const [stored, setStored] = useState<Draft | null>(serverDraft)
  const [syncState, setSyncState] = useState<SyncState>('synced')
  // Stable id for the lazily created draft.
  const [workoutId] = useState(() => crypto.randomUUID())

  // updatedAt 0: a fallback is never stored; the first dispatch stamps it.
  const fallback = useMemo(() => createDraft(plan, workoutId, 0), [plan, workoutId])

  const draftRef = useRef<Draft | null>(serverDraft)
  const planRef = useRef(plan)
  const unpushedRef = useRef(false)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const attemptRef = useRef(0)
  const inflightRef = useRef<Promise<void> | null>(null)
  const pullingRef = useRef(false)

  useEffect(() => {
    planRef.current = plan
  }, [plan])

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) clearTimeout(timerRef.current)
    timerRef.current = null
  }, [])

  /** Sets the draft in memory and localStorage. `unpushed` defaults to keeping the current flag. */
  const commit = useCallback((draft: Draft | null, unpushed = unpushedRef.current) => {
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
      timerRef.current = setTimeout(() => {
        timerRef.current = null
        flushRef.current()
      }, delay)
    },
    [clearTimer],
  )

  const flush = useCallback(() => {
    const draft = draftRef.current
    if (!draft || !unpushedRef.current) return
    // One push at a time; a change made meanwhile is pushed when this one settles.
    if (inflightRef.current) return
    clearTimer()
    const run = (async () => {
      try {
        await pushDraft(draft)
        attemptRef.current = 0
        const current = draftRef.current
        // Clear the flag only if no newer change happened while the push was in flight.
        if (current && current.workoutId === draft.workoutId && current.updatedAt === draft.updatedAt) {
          unpushedRef.current = false
          writeLocal(current, false)
        }
        setSyncState(unpushedRef.current ? 'pending' : 'synced')
      } catch {
        if (!draftRef.current) return // discarded or saved meanwhile
        setSyncState('error')
        const delay = BACKOFF_MS[Math.min(attemptRef.current, BACKOFF_MS.length - 1)]
        attemptRef.current += 1
        schedule(delay)
        return
      } finally {
        inflightRef.current = null
      }
      if (unpushedRef.current && timerRef.current === null) flushRef.current()
    })()
    inflightRef.current = run
  }, [clearTimer, schedule])

  useEffect(() => {
    flushRef.current = flush
  }, [flush])

  /** Applies a resolveDraft result against the current local state. */
  const apply = useCallback(
    (result: { draft: Draft | null; push: boolean }) => {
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

  // On mount, and whenever the server copy changes (router.refresh), reconcile with localStorage.
  useEffect(() => {
    const { local, unpushed } = readLocal()
    unpushedRef.current = unpushed || unpushedRef.current
    apply(resolveDraft(local, serverDraft, unpushedRef.current))
  }, [serverDraft, apply])

  const pull = useCallback(async () => {
    if (pullingRef.current) return
    pullingRef.current = true
    try {
      const { data, error } = await createClient().from('drafts').select('data').maybeSingle()
      if (error) return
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
      clearTimer()
      // Navigating away inside the debounce window: push now rather than wait for the next mount.
      flushRef.current()
    }
  }, [pull, clearTimer])

  const dispatch = useCallback(
    (action: DraftAction) => {
      const now = Date.now()
      const base = draftRef.current ?? createDraft(planRef.current, workoutId, now)
      commit(draftReducer(base, action, now), true)
      setSyncState(s => (s === 'error' ? s : 'pending'))
      schedule(DEBOUNCE_MS)
    },
    [commit, schedule, workoutId],
  )

  const dropLocal = useCallback(() => {
    clearTimer()
    attemptRef.current = 0
    commit(null, false)
    setSyncState('synced')
  }, [clearTimer, commit])

  const discard = useCallback(async () => {
    const inflight = inflightRef.current
    dropLocal()
    // A push still in flight would recreate the row after the delete.
    if (inflight) await inflight
    await deleteDraft()
    router.refresh()
  }, [dropLocal, router])

  const clearAfterSave = useCallback(() => {
    const inflight = inflightRef.current
    dropLocal()
    // A push that lands after the save RPC would resurrect the saved draft.
    if (inflight) void inflight.then(() => deleteDraft()).catch(() => {})
  }, [dropLocal])

  return {
    draft: stored ?? fallback,
    persisted: stored !== null,
    dispatch,
    discard,
    clearAfterSave,
    syncState,
  }
}
