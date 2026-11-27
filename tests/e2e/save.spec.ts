import { expect, test } from '@playwright/test'
import { resetDb, signIn } from './helpers'

// The save test inserts a session, which changes the plan for every later spec and project.
test.afterAll(() => resetDb())

test('save full workout updates progress', async ({ page }) => {
  await signIn(page)
  await page.getByRole('button', { name: 'Bench Press 47.5 kg' }).click()
  await page.getByRole('button', { name: '+2.5' }).click()
  await page.getByRole('button', { name: 'Done' }).click()
  await page.getByRole('link', { name: 'Start Workout A' }).click()
  for (const n of ['Squat', 'Bench Press']) await page.getByRole('button', { name: `${n} all sets` }).click()
  await page.getByRole('button', { name: 'Finish' }).click()
  const dlg = page.getByRole('dialog', { name: 'Training summary' })
  // The decision selector is a ToggleGroup of pressed buttons, not radios.
  await expect(
    dlg.getByRole('group', { name: 'Squat decision' }).getByRole('button', { name: 'Increase' }),
  ).toHaveAttribute('aria-pressed', 'true')
  await expect(
    dlg.getByRole('group', { name: 'Barbell Row decision' }).getByRole('button', { name: 'Same' }),
  ).toHaveAttribute('aria-pressed', 'true')
  await expect(dlg).toContainText('50kg × 5/5 sets')
  await dlg.getByRole('button', { name: 'Save' }).dblclick() // Review Focus 2
  await expect(page.getByText('Workout saved')).toBeVisible()
  await expect(page).toHaveURL('/')
  await expect(page.getByRole('table').getByRole('row')).toHaveCount(21)
  const more = page.getByRole('button', { name: 'Load more' })
  while (await more.count()) await more.click()
  await expect(page.getByRole('table').getByRole('row')).toHaveCount(66) // header + 65: exactly one new session
  await expect(page.getByRole('region', { name: /Last session/ })).toContainText('Workout A')
  await expect(page.getByRole('region', { name: /Next/ })).toContainText('Workout B')
  await expect(page.getByRole('button', { name: 'Squat 105 kg' })).toBeVisible()
})

test('failed save keeps state', async ({ page }) => {
  await signIn(page)
  await page.goto('/workout')
  await page.getByRole('button', { name: 'Squat set 1' }).click()
  await page.route('**/rest/v1/rpc/save_workout', r => r.abort())
  await page.getByRole('button', { name: 'Finish' }).click()
  const dlg = page.getByRole('dialog', { name: 'Training summary' })
  await dlg.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByText("Couldn't save — try again")).toBeVisible()
  await expect(page).toHaveURL('/workout')
  await expect(dlg).toBeVisible()
  await expect(dlg.getByRole('button', { name: 'Save' })).toBeEnabled()
  await dlg.getByRole('button', { name: 'Continue workout' }).click()
  await expect(page.getByRole('button', { name: 'Squat set 1' })).toHaveAttribute('aria-pressed', 'true')
})
