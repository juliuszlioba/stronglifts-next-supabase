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
const pullResponse = vi.hoisted(() => ({ next: null as null | Promise<{ data: unknown; error: null }> }))
vi.mock('@/lib/supabase/client', () => ({
  createClient: () => ({
    from: () => ({
      select: () => ({
        maybeSingle: () => pullResponse.next ?? Promise.resolve({ data: null, error: null }),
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
  act(() => result.current.beginSave())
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
  act(() => result.current.beginSave())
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
