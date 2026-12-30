import { afterEach, expect, test, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { HistoryTable } from '@/components/progress/history-table'
import { WorkoutWeeks } from '@/components/progress/workout-calendar'
import { fetchHistoryMonth, fetchHistoryPage } from '@/lib/data/history'
import { monthDays, monthStart, weekDays } from '@/lib/domain/calendar'
import type { WorkoutRecord } from '@/lib/domain/types'

vi.mock('@/lib/data/history', () => ({ fetchHistoryMonth: vi.fn(), fetchHistoryPage: vi.fn() }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }))

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.clearAllMocks()
})

function workout(day: string, weightKg: number): WorkoutRecord {
  return {
    id: day + weightKg, day, createdAt: day + 'T12:00:00Z', type: 'workout_a',
    lifts: [{ liftId: 'squat', weightKg, setsDone: 4, setsTotal: 5, decision: 'keep' }],
    assistance: [],
  }
}

test('local dates span leap months, Sunday year boundaries and daylight saving', () => {
  expect(monthDays('2024-02-01').at(-1)).toBe('2024-02-29')
  expect(monthStart('2026-01-31', -1)).toBe('2025-12-01')
  expect(weekDays('2027-01-03')[0]).toBe('2026-12-28')
  expect(weekDays('2026-09-27').at(-1)).toBe('2026-09-27')
})

test('calendar shows all sessions on a day and fetches incomplete months without losing list pages', async () => {
  vi.mocked(fetchHistoryPage).mockResolvedValue([workout('2026-10-25', 75)])
  vi.mocked(fetchHistoryMonth).mockResolvedValue([workout('2026-10-25', 75), workout('2026-10-01', 65)])
  render(<HistoryTable recent={[workout('2026-11-26', 90), workout('2026-11-26', 85), workout('2026-10-30', 80)]} total={5} />)
  fireEvent.click(screen.getByText('Load more'))
  await screen.findByText('Oct 25')
  expect(screen.getByRole('table')).toBeVisible()
  expect(screen.getAllByRole('button', { name: 'View summary' })).toHaveLength(2)
  expect(fetchHistoryMonth).not.toHaveBeenCalled()
  fireEvent.click(screen.getByLabelText('Previous month'))
  fireEvent.click(await screen.findByLabelText(/October 1, 2026, workout logged/))
  expect(screen.getByText('65', { exact: true })).toHaveTextContent('65 kg')
  expect(screen.getByText('4 of 5 sets completed')).toBeVisible()
  expect(fetchHistoryMonth).toHaveBeenCalledWith('2026-10-01')
  expect(screen.queryByRole('group', { name: 'History view' })).toBeNull()
  expect(screen.getByText('Oct 25')).toBeVisible()
})

test('home shows both weeks across New Year and opens a previous week workout', () => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(2027, 0, 1, 12))
  render(<WorkoutWeeks workouts={[workout('2026-12-30', 90), workout('2026-12-21', 85)]} />)
  expect(screen.getByText('Dec 21 – Dec 27')).toBeVisible()
  expect(screen.getByText('Dec 28 – Jan 3')).toBeVisible()
  expect(screen.getAllByRole('button')).toHaveLength(14)
  fireEvent.click(screen.getByLabelText(/December 21, 2026, workout logged/))
  expect(screen.getByRole('dialog')).toHaveTextContent('85 kg')
  expect(screen.queryByLabelText('Delete last workout')).toBeNull()
})

test('after a training break both weeks can be shifted to the latest workout', () => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(2026, 11, 30, 12))
  render(<WorkoutWeeks workouts={[workout('2026-11-26', 90)]} />)
  fireEvent.click(screen.getByText('Show last active week'))
  expect(screen.getByText('Nov 16 – Nov 22')).toBeVisible()
  expect(screen.getByText('Nov 23 – Nov 29')).toBeVisible()
  fireEvent.click(screen.getByText('Back to this week'))
  expect(screen.getByText('This week')).toBeVisible()
})
