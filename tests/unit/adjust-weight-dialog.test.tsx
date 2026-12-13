import { afterEach, expect, test, vi } from 'vitest'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AdjustWeightDialog } from '@/components/weight/adjust-weight-dialog'

afterEach(cleanup)

test('steps, clamps and shows plates', async () => {
  const onChange = vi.fn()
  const { rerender } = render(<AdjustWeightDialog liftName="Squat" weightKg={102.5} onChange={onChange} trigger={<button>open</button>} />)
  await userEvent.click(screen.getByText('open'))
  expect(screen.getByRole('dialog', { name: 'Adjust weight' })).toHaveAccessibleDescription('Squat')
  expect(document.querySelectorAll('[data-plate]')).toHaveLength(3)          // 25,15,1.25
  await userEvent.click(screen.getByRole('button', { name: '+2.5' }))
  expect(onChange).toHaveBeenLastCalledWith(105)
  rerender(<AdjustWeightDialog liftName="Squat" weightKg={2.5} onChange={onChange} trigger={<button>open</button>} />)
  await userEvent.click(screen.getByRole('button', { name: '−5' }))
  expect(onChange).toHaveBeenLastCalledWith(0)
  rerender(<AdjustWeightDialog liftName="Squat" weightKg={20} onChange={onChange} trigger={<button>open</button>} />)
  expect(document.querySelectorAll('[data-plate]')).toHaveLength(0)
})

test('keeps the trigger name, is named "Adjust weight" and Done closes it', async () => {
  render(<AdjustWeightDialog liftName="Squat" weightKg={500} onChange={vi.fn()} trigger={<button type="button">Squat 500 kg</button>} />)
  await userEvent.click(screen.getByRole('button', { name: 'Squat 500 kg' }))
  const dialog = screen.getByRole('dialog', { name: 'Adjust weight' })
  expect(dialog).toHaveTextContent('500 kg')
  for (const name of ['−5', '−2.5', '+2.5', '+5']) expect(screen.getByRole('button', { name })).toBeInTheDocument()
  expect(screen.getByRole('img', { name: '10 plates per side' })).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Done' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
})

test('the largest-plate toggle switches between 25 and 20 kg and is remembered', async () => {
  localStorage.clear()
  render(<AdjustWeightDialog liftName="Squat" weightKg={70} onChange={vi.fn()} trigger={<button>open</button>} />)
  await userEvent.click(screen.getByText('open'))
  expect(screen.getByText('25 kg per side')).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: '20 kg' }))
  expect(screen.getByText('20 + 5 kg per side')).toBeInTheDocument()
  expect(localStorage.getItem('stronglifts:max-plate-kg')).toBe('20')
  // Clicking the pressed option keeps it selected.
  await userEvent.click(screen.getByRole('button', { name: '20 kg' }))
  expect(screen.getByText('20 + 5 kg per side')).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: '25 kg' }))
  expect(screen.getByText('25 kg per side')).toBeInTheDocument()
})
