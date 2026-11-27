import { beforeEach, expect, test, vi } from 'vitest'
import { createDraft } from '@/lib/domain/draft'
import { pushDraft } from '@/lib/data/mutations'

const db = vi.hoisted(() => ({ savedCount: 0, upsert: vi.fn(async () => ({ error: null })) }))
vi.mock('@/lib/supabase/client', () => ({
  createClient: () => ({
    from: (table: string) =>
      table === 'workouts'
        ? { select: () => ({ eq: async () => ({ count: db.savedCount, error: null }) }) }
        : { upsert: db.upsert },
  }),
}))

const draft = createDraft(
  { type: 'workout_a', weights: { squat: 20, benchPress: 20, barbellRow: 20, overheadPress: 20, deadlift: 20 } },
  'w-1',
  1_000,
)

beforeEach(() => db.upsert.mockClear())

test('pushDraft upserts a draft whose workout is not saved yet', async () => {
  db.savedCount = 0
  await pushDraft(draft)
  expect(db.upsert).toHaveBeenCalledTimes(1)
})

test('race 2: pushDraft skips the upsert once the workout is saved', async () => {
  db.savedCount = 1
  await pushDraft(draft)
  expect(db.upsert).not.toHaveBeenCalled()
})
