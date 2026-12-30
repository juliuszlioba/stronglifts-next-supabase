import { expect, test, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { HistoryTable } from '@/components/progress/history-table'

vi.mock('@/lib/data/history', () => ({ fetchHistoryPage: vi.fn() }))

test('History explains where saved workouts will appear for a new account', () => {
  render(<HistoryTable recent={[]} total={0} />)
  expect(screen.getByRole('heading', { level: 1, name: 'History' })).toBeVisible()
  expect(screen.getByText('0 workouts')).toBeVisible()
  expect(screen.getByText(/Your workouts will appear here/)).toBeVisible()
  expect(screen.queryByRole('table')).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Load more' })).not.toBeInTheDocument()
})

test('only linked workouts have a Garmin shortcut that bypasses the session dialog', () => {
  const workout = { day: '2026-11-26', type: 'workout_a' as const, createdAt: 't', lifts: [], assistance: [] }
  render(<HistoryTable total={3} recent={[
    { ...workout, id: 'a', garminActivityId: '123' },
    { ...workout, id: 'b', garminActivityId: '' },
    { ...workout, id: 'c', garminActivityId: null },
  ]} />)
  const link = screen.getByRole('link', { name: /Garmin Connect/ })
  expect(link).toHaveAttribute('href', 'https://connect.garmin.com/modern/activity/123')
  expect(link).toHaveAttribute('target', '_blank')
  link.click()
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
})
