import { expect, test } from '@playwright/test'
import { resetDb, signIn } from './helpers'

// The save test inserts a session, which changes the plan for every later spec and project.
test.afterAll(() => resetDb())

test('save full workout updates progress', async ({ page }) => {
  await signIn(page)
  await page.getByRole('button', { name: 'Bench Press 47.5 kg' }).click()
  await page.getByRole('button', { name: '+2.5' }).click()
  await page.getByRole('button', { name: 'Done' }).click()
  await page.getByRole('link', { name: 'Start workout A' }).click()
  for (const n of ['Squat', 'Bench Press']) await page.getByRole('button', { name: `${n} all sets` }).click()
  await page.getByRole('button', { name: 'Finish' }).click()
  const dlg = page.getByRole('dialog', { name: 'Review workout' })
  // The decision selector is a ToggleGroup of pressed buttons, not radios.
  await expect(
    dlg.getByRole('group', { name: 'Squat decision' }).getByRole('button', { name: 'Increase' }),
  ).toHaveAttribute('aria-pressed', 'true')
  await expect(
    dlg.getByRole('group', { name: 'Barbell Row decision' }).getByRole('button', { name: 'Same' }),
  ).toHaveAttribute('aria-pressed', 'true')
  await expect(dlg.getByRole('listitem').filter({ hasText: 'Bench Press' })).toContainText(/5\/5 sets.*50\s*kg/)
  await dlg.getByRole('button', { name: 'Save workout' }).dblclick() // Review Focus 2
  await expect(page.getByText('Workout saved')).toBeVisible()
  await expect(page).toHaveURL('/')
  await expect(page.getByRole('region', { name: /Last workout/ })).toContainText('Workout A')
  await expect(page.getByRole('region', { name: /Up next/ })).toContainText('Workout B')
  await expect(page.getByRole('button', { name: 'Squat 105 kg' })).toBeVisible()
  await page.getByRole('link', { name: 'View history' }).click()
  await expect(page.getByRole('table').getByRole('row')).toHaveCount(21)
  const more = page.getByRole('button', { name: 'Load more' })
  while (await more.count()) await more.click()
  await expect(page.getByRole('table').getByRole('row')).toHaveCount(66) // header + 65: exactly one new session
})

test('failed save keeps state', async ({ page }) => {
  await signIn(page)
  await page.goto('/workout')
  await page.getByRole('button', { name: 'Squat set 1' }).click()
  await page.route('**/rest/v1/rpc/save_workout', r => r.abort())
  await page.getByRole('button', { name: 'Finish' }).click()
  const dlg = page.getByRole('dialog', { name: 'Review workout' })
  await dlg.getByRole('button', { name: 'Save workout' }).click()
  await expect(page.getByText("Couldn't save — try again")).toBeVisible()
  await expect(page).toHaveURL('/workout')
  await expect(dlg).toBeVisible()
  await expect(dlg.getByRole('button', { name: 'Save workout' })).toBeEnabled()
  await dlg.getByRole('button', { name: 'Continue workout' }).click()
  await expect(page.getByRole('button', { name: 'Squat set 1' })).toHaveAttribute('aria-pressed', 'true')
})

// cacheComponents keeps visited pages alive (hidden by <Activity>), so the workout screen and its
// draft hook survive the save. The second workout must get a fresh id and a usable dialog.
test('a second workout without a reload saves a second session', async ({ page }) => {
  test.setTimeout(120_000)
  resetDb() // the first test already added a session; count from the seed
  await signIn(page)
  await page.getByRole('link', { name: 'Start workout A' }).click()
  await expect(page).toHaveURL('/workout')
  await page.getByRole('button', { name: 'Squat all sets' }).click()
  await page.getByRole('button', { name: 'Finish' }).click()
  await page.getByRole('dialog', { name: 'Review workout' }).getByRole('button', { name: 'Save workout' }).click()
  await expect(page.getByText('Workout saved')).toBeVisible()
  await expect(page).toHaveURL('/')
  await expect(page.getByRole('region', { name: /Up next/ })).toContainText('Workout B')

  // No reload: the header link brings back the preserved workout page.
  await page.getByRole('link', { name: 'Workout', exact: true }).click()
  await expect(page).toHaveURL('/workout')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Workout B' })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('button', { name: 'Squat set 1' })).toHaveAttribute('aria-pressed', 'false')
  await page.getByRole('button', { name: 'Deadlift all sets' }).click()
  await page.getByRole('button', { name: 'Finish' }).click()
  const dlg = page.getByRole('dialog', { name: 'Review workout' })
  const save = dlg.getByRole('button', { name: 'Save workout' })
  await expect(save).toBeEnabled()
  await expect(save).toHaveText('Save workout')
  await save.click()
  await expect(page).toHaveURL('/')
  await expect(page.getByRole('region', { name: /Last workout/ })).toContainText('Workout B')

  await page.getByRole('link', { name: 'View history' }).click()
  const more = page.getByRole('button', { name: 'Load more' })
  await expect(page.getByRole('table').getByRole('row')).toHaveCount(21)
  while (await more.count()) await more.click()
  await expect(page.getByRole('table').getByRole('row')).toHaveCount(67) // header + 64 seeded + 2 new
})
