import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { act, cleanup, renderHook } from '@testing-library/react'
import { createDraft, type Draft } from '@/lib/domain/draft'
import type { Plan } from '@/lib/domain/types'
import { DRAFT_KEY, UNPUSHED_KEY, useDraftSync } from '@/lib/draft/use-draft-sync'
import { deleteDraft, pushDraft } from '@/lib/data/mutations'

vi.mock('@/lib/data/mutations', () => ({
  pushDraft: vi.fn(),
  deleteDraft: vi.fn(async () => {}),
  saveWorkout: vi.fn(async () => {}),
}))

// The focus pull's response is controlled per test.
const pullResponse = vi.hoisted(() => ({ next: null as null | Promise<{ data: unknown; error: null }>, calls: 0 }))
vi.mock('@/lib/supabase/client', () => ({
  createClient: () => ({
    from: () => ({
      select: () => ({
        maybeSingle: () => {
          pullResponse.calls += 1
          return pullResponse.next ?? Promise.resolve({ data: null, error: null })
        },
      }),
    }),
  }),
}))
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }))

const plan: Plan = { type: 'workout_a', weights: { squat: 100, benchPress: 50, barbellRow: 50, overheadPress: 35, deadlift: 110 } }
const push = vi.mocked(pushDraft)

function deferred<T = void>() {
  let resolve!: (v: T) => void
  let reject!: (e: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

const tick = (ms = 0) => act(async () => {
  await vi.advanceTimersByTimeAsync(ms)
})
const bench = (kg: number) => ({ kind: 'setWeight', liftId: 'benchPress', weightKg: kg }) as const
const storedDraft = () => JSON.parse(localStorage.getItem(DRAFT_KEY) ?? 'null') as Draft | null

beforeEach(() => {
  vi.useFakeTimers()
  localStorage.clear()
  push.mockReset()
  vi.mocked(deleteDraft).mockClear()
  pullResponse.next = null
  pullResponse.calls = 0
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

test('debounces the push and clears the unpushed flag on success', async () => {
  push.mockResolvedValue()
  const { result } = renderHook(() => useDraftSync({ serverDraft: null, plan }))
  act(() => result.current.dispatch(bench(52.5)))
  expect(localStorage.getItem(UNPUSHED_KEY)).toBe('1')
  await tick(799)
  expect(push).not.toHaveBeenCalled()
  await tick(1)
  expect(push).toHaveBeenCalledTimes(1)
  expect(localStorage.getItem(UNPUSHED_KEY)).toBeNull()
  expect(result.current.syncState).toBe('synced')
})

test('race 1: a push failing after unmount never retries', async () => {
  const pending = deferred()
  push.mockReturnValueOnce(pending.promise).mockResolvedValue()
  const { result, unmount } = renderHook(() => useDraftSync({ serverDraft: null, plan }))
  act(() => result.current.dispatch(bench(52.5)))
  await tick(800)
  expect(push).toHaveBeenCalledTimes(1)
  unmount()
  pending.reject(new Error('offline'))
  await tick(10 * 60_000)
  expect(push).toHaveBeenCalledTimes(1)
  expect(localStorage.getItem(UNPUSHED_KEY)).toBe('1') // the next mount pushes it
})

test("race 1: a dead instance's late success doesn't clobber the new page's copy", async () => {
  const pending = deferred()
  push.mockReturnValueOnce(pending.promise).mockResolvedValue()
  const first = renderHook(() => useDraftSync({ serverDraft: null, plan }))
  act(() => first.result.current.dispatch(bench(52.5)))
  await tick(800)
  first.unmount()

  push.mockImplementation(() => new Promise(() => {})) // the new page's push stays in flight
  const second = renderHook(() => useDraftSync({ serverDraft: null, plan }))
  await tick()
  act(() => second.result.current.dispatch(bench(55)))
  pending.resolve()
  await tick()
  expect(storedDraft()?.lifts.benchPress.weightKg).toBe(55)
  expect(localStorage.getItem(UNPUSHED_KEY)).toBe('1')
})

test('race 1: a push that fails while mounted retries with backoff', async () => {
  push.mockRejectedValue(new Error('offline'))
  const { result } = renderHook(() => useDraftSync({ serverDraft: null, plan }))
  act(() => result.current.dispatch(bench(52.5)))
  await tick(800)
  expect(result.current.syncState).toBe('error')
  await tick(2_000)
  expect(push).toHaveBeenCalledTimes(2)
  await tick(5_000)
  expect(push).toHaveBeenCalledTimes(3)
})

test('race 2: beginSave cancels the pending push and blocks new ones', async () => {
  push.mockResolvedValue()
  const { result } = renderHook(() => useDraftSync({ serverDraft: null, plan }))
  act(() => result.current.dispatch(bench(52.5)))
  act(() => {
    void result.current.beginSave()
  })
  act(() => window.dispatchEvent(new Event('pagehide')))
  await tick(60_000)
  expect(push).not.toHaveBeenCalled()
  act(() => result.current.clearAfterSave())
  await tick(60_000)
  expect(push).not.toHaveBeenCalled()
  expect(result.current.persisted).toBe(false)
  expect(localStorage.getItem(DRAFT_KEY)).toBeNull()
})

test('race 2: endSave after a failed save pushes the unpushed change', async () => {
  push.mockResolvedValue()
  const { result } = renderHook(() => useDraftSync({ serverDraft: null, plan }))
  act(() => result.current.dispatch(bench(52.5)))
  act(() => {
    void result.current.beginSave()
  })
  await tick(5_000)
  expect(push).not.toHaveBeenCalled()
  act(() => result.current.endSave())
  await tick()
  expect(push).toHaveBeenCalledTimes(1)
})

test('race 3: a focus pull resolving after clearAfterSave does not bring the draft back', async () => {
  const server = createDraft(plan, 'saved-id', 1_000)
  const pulled = deferred<{ data: unknown; error: null }>()
  pullResponse.next = pulled.promise
  const { result } = renderHook(() => useDraftSync({ serverDraft: server, plan }))
  await tick()
  expect(result.current.persisted).toBe(true)
  act(() => window.dispatchEvent(new Event('focus')))
  act(() => result.current.clearAfterSave())
  pulled.resolve({ data: { data: server }, error: null })
  await tick()
  expect(result.current.persisted).toBe(false)
  expect(localStorage.getItem(DRAFT_KEY)).toBeNull()
})

test('race 3: a focus pull resolving during discard does not bring the draft back', async () => {
  const server = createDraft(plan, 'draft-id', 1_000)
  const pulled = deferred<{ data: unknown; error: null }>()
  const deleted = deferred()
  vi.mocked(deleteDraft).mockReturnValueOnce(deleted.promise)
  pullResponse.next = pulled.promise
  const { result } = renderHook(() => useDraftSync({ serverDraft: server, plan }))
  await tick()
  let discarding!: Promise<void>
  act(() => {
    discarding = result.current.discard()
  })
  act(() => window.dispatchEvent(new Event('focus'))) // starts after the drop, before the delete lands
  pulled.resolve({ data: { data: server }, error: null })
  await tick()
  expect(result.current.persisted).toBe(false)
  deleted.resolve()
  await act(() => discarding)
  expect(result.current.persisted).toBe(false)
})

test('save race 1: after a failed save (lost response), a focus pull never drops the draft', async () => {
  push.mockResolvedValue() // after the RPC committed, pushDraft skips the upsert and resolves
  const { result } = renderHook(() => useDraftSync({ serverDraft: null, plan }))
  act(() => result.current.dispatch(bench(52.5)))
  await tick(800)
  const workoutId = result.current.draft.workoutId
  await act(() => result.current.beginSave())
  act(() => result.current.endSave()) // the client saw an error; the server has no draft any more
  await tick()
  act(() => window.dispatchEvent(new Event('focus')))
  act(() => document.dispatchEvent(new Event('visibilitychange')))
  await tick()
  expect(pullResponse.calls).toBe(0)
  expect(result.current.persisted).toBe(true)
  expect(result.current.draft.workoutId).toBe(workoutId) // a retry reuses the id: the RPC is idempotent
  expect(result.current.draft.lifts.benchPress.weightKg).toBe(52.5)
  expect(storedDraft()?.workoutId).toBe(workoutId)
})

test('save race 1: a server copy arriving while a save is pending does not replace the local draft', async () => {
  push.mockResolvedValue()
  const { result, rerender } = renderHook(({ serverDraft }) => useDraftSync({ serverDraft, plan }), {
    initialProps: { serverDraft: null as Draft | null },
  })
  act(() => result.current.dispatch(bench(52.5)))
  await tick(800)
  await act(() => result.current.beginSave())
  act(() => result.current.endSave())
  rerender({ serverDraft: createDraft(plan, 'other-id', Date.now() + 60_000) })
  await tick()
  expect(result.current.draft.lifts.benchPress.weightKg).toBe(52.5)
  expect(result.current.draft.workoutId).not.toBe('other-id')
})

test('save race 1: clearAfterSave and discard end the pending save, so pulls resume', async () => {
  push.mockResolvedValue()
  const { result } = renderHook(() => useDraftSync({ serverDraft: null, plan }))
  act(() => result.current.dispatch(bench(52.5)))
  await act(() => result.current.beginSave())
  act(() => result.current.clearAfterSave())
  act(() => window.dispatchEvent(new Event('focus')))
  await tick()
  expect(pullResponse.calls).toBe(1)

  act(() => result.current.dispatch(bench(55)))
  await act(() => result.current.beginSave())
  act(() => result.current.endSave())
  await act(() => result.current.discard())
  act(() => window.dispatchEvent(new Event('focus')))
  await tick()
  expect(pullResponse.calls).toBe(2)
})

test('save race 2: beginSave resolves only after the in-flight push settles, ignoring its error', async () => {
  const pending = deferred()
  push.mockReturnValueOnce(pending.promise).mockResolvedValue()
  const { result } = renderHook(() => useDraftSync({ serverDraft: null, plan }))
  act(() => result.current.dispatch(bench(52.5)))
  await tick(800)
  expect(push).toHaveBeenCalledTimes(1)
  let settled = false
  act(() => {
    void result.current.beginSave().then(() => {
      settled = true
    })
  })
  await tick()
  expect(settled).toBe(false)
  pending.reject(new Error('offline'))
  await tick()
  expect(settled).toBe(true)
  await tick(60_000)
  expect(push).toHaveBeenCalledTimes(1) // no retry while saving
})

test('save race 2: beginSave resolves at once with no push in flight', async () => {
  const { result } = renderHook(() => useDraftSync({ serverDraft: null, plan }))
  await act(() => result.current.beginSave())
  expect(push).not.toHaveBeenCalled()
})

// cacheComponents keeps the hook instance alive across a save, so a saved id must never come back.
test('ids: a draft created after clearAfterSave gets a fresh workout id', async () => {
  push.mockResolvedValue()
  const { result } = renderHook(() => useDraftSync({ serverDraft: null, plan }))
  act(() => result.current.dispatch(bench(52.5)))
  const saved = result.current.draft.workoutId
  await act(() => result.current.beginSave())
  act(() => result.current.clearAfterSave())
  expect(result.current.draft.workoutId).not.toBe(saved) // the fallback too
  act(() => result.current.dispatch(bench(55)))
  expect(result.current.draft.workoutId).not.toBe(saved)
  expect(storedDraft()?.workoutId).toBe(result.current.draft.workoutId)
})

test('ids: saving the untouched fallback renews its id', async () => {
  const { result } = renderHook(() => useDraftSync({ serverDraft: null, plan }))
  await tick()
  const saved = result.current.draft.workoutId
  await act(() => result.current.beginSave())
  act(() => result.current.clearAfterSave())
  expect(result.current.draft.workoutId).not.toBe(saved)
})

test('ids: a draft created after discard gets a fresh workout id', async () => {
  push.mockResolvedValue()
  const { result } = renderHook(() => useDraftSync({ serverDraft: null, plan }))
  act(() => result.current.dispatch(bench(52.5)))
  const discarded = result.current.draft.workoutId
  await act(() => result.current.discard())
  act(() => result.current.dispatch(bench(55)))
  expect(result.current.draft.workoutId).not.toBe(discarded)
})

test('ids: a draft dropped by a pull (saved elsewhere) is not reused', async () => {
  const server = createDraft(plan, 'saved-elsewhere', 1_000)
  const { result, rerender } = renderHook(({ serverDraft }) => useDraftSync({ serverDraft, plan }), {
    initialProps: { serverDraft: server as Draft | null },
  })
  await tick()
  expect(result.current.draft.workoutId).toBe('saved-elsewhere')
  rerender({ serverDraft: null }) // router.refresh after the other device saved it
  await tick()
  expect(result.current.persisted).toBe(false)
  act(() => result.current.dispatch(bench(55)))
  expect(result.current.draft.workoutId).not.toBe('saved-elsewhere')
})

test('ids: the id stays put while a save is pending, so a retry is idempotent', async () => {
  const { result, rerender } = renderHook(({ serverDraft }) => useDraftSync({ serverDraft, plan }), {
    initialProps: { serverDraft: null as Draft | null },
  })
  await tick()
  const id = result.current.draft.workoutId
  await act(() => result.current.beginSave())
  act(() => result.current.endSave())
  rerender({ serverDraft: null })
  act(() => window.dispatchEvent(new Event('focus')))
  await tick()
  expect(result.current.draft.workoutId).toBe(id)
})
