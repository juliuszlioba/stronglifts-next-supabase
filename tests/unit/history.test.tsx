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
