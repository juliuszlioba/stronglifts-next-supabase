import { expect, test } from '@playwright/test'
import { resetDb, signIn } from './helpers'

// Both tests change the seeded history.
test.beforeEach(() => resetDb())
test.afterAll(() => resetDb())

test('editing the last session updates it and the plan', async ({ page }) => {
  await signIn(page)
  const last = page.getByRole('region', { name: /Last session/ })
  const next = page.getByRole('region', { name: /Next/ })
  await expect(next.getByRole('button', { name: 'Squat 102.5 kg' })).toBeVisible()

  await last.getByRole('button', { name: 'Edit last session' }).click()
  const dlg = page.getByRole('dialog', { name: 'Edit last session' })
  await dlg.getByRole('button', { name: 'Squat one set more' }).click()
  // 5/5 sets: the decision follows the sets until one is picked by hand.
  await expect(
    dlg.getByRole('group', { name: 'Squat decision' }).getByRole('button', { name: 'Increase' }),
  ).toHaveAttribute('aria-pressed', 'true')
  await dlg.getByRole('button', { name: 'Save changes' }).click()

  await expect(page.getByText('Workout updated')).toBeVisible()
  await expect(dlg).toBeHidden()
  await expect(last).toContainText('5/5 sets')
  await expect(next.getByRole('button', { name: 'Squat 105 kg' })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('region', { name: /Next/ }).getByRole('button', { name: 'Squat 105 kg' })).toBeVisible()
})

test('deleting the last session plans from the one before, keeping hand-set weights', async ({ page }) => {
  await signIn(page)
  const next = page.getByRole('region', { name: /Next/ })
  // A hand-set weight makes a draft, which must follow the new plan but keep this weight.
  await next.getByRole('button', { name: 'Squat 102.5 kg' }).click()
  await page.getByRole('button', { name: '+5' }).click()
  await page.getByRole('button', { name: 'Done' }).click()
  await expect(next.getByRole('button', { name: 'Squat 107.5 kg' })).toBeVisible()

  await page.getByRole('region', { name: /Last session/ }).getByRole('button', { name: 'Delete last session' }).click()
  await page.getByRole('dialog', { name: 'Delete this session?' }).getByRole('button', { name: 'Delete' }).click()

  await expect(page.getByText('Workout deleted')).toBeVisible()
  const last = page.getByRole('region', { name: /Last session/ })
  await expect(last).toContainText('Nov 24')
  await expect(last).toContainText('Workout A')
  await expect(next).toContainText('Workout B')
  await expect(next.getByRole('button', { name: 'Squat 107.5 kg' })).toBeVisible()

  await page.waitForTimeout(1200) // > debounce
  await page.evaluate(() => localStorage.clear()) // prove the rebased draft reached the server
  await page.reload()
  await expect(page.getByRole('region', { name: /Next/ })).toContainText('Workout B')
  const more = page.getByRole('button', { name: 'Load more' })
  while (await more.count()) await more.click()
  await expect(page.getByRole('table').getByRole('row')).toHaveCount(64) // header + 63
})
