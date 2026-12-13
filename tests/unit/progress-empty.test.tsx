import { afterEach, expect, test, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { ProgressView } from '@/components/progress/progress-view'
import { liftLog } from '@/lib/domain/chart'

vi.mock('@/lib/data/mutations', () => ({
  pushDraft: vi.fn(async () => {}),
  deleteDraft: vi.fn(async () => {}),
  saveWorkout: vi.fn(async () => {}),
}))
vi.mock('@/lib/supabase/client', () => ({
  createClient: () => ({
    from: () => ({ select: () => ({ maybeSingle: async () => ({ data: null, error: null }) }) }),
  }),
}))
vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn(), replace: vi.fn() }),
}))

afterEach(() => {
  cleanup()
  localStorage.clear()
})

// Review Focus 5: a brand-new account.
test('empty history shows welcome and 20 kg plan', () => {
  const empty = liftLog([])
  render(<ProgressView progress={{ recent: [], total: 0, plan: [], lifts: empty }} serverDraft={null} />)
  expect(screen.getByRole('link', { name: 'Start workout A' })).toBeVisible()
  expect(screen.getByRole('button', { name: 'Squat 20 kg' })).toBeVisible()
  expect(screen.getByRole('button', { name: 'Bench Press 20 kg' })).toBeVisible()
  expect(screen.getByRole('button', { name: 'Barbell Row 20 kg' })).toBeVisible()
  expect(screen.getByRole('region', { name: /Up next/ })).toHaveTextContent('Workout A')
  expect(screen.queryByRole('region', { name: /Last workout/ })).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Reset to plan' })).not.toBeInTheDocument()
})
