import { expect, test } from '@playwright/test'
import { signIn } from './helpers'

test('charts per lift, range switch, drop markers', async ({ page }) => {
  await signIn(page)
  await expect(page.getByRole('img', { name: /^Squat: .* kg to 102.5 kg$/ })).toBeVisible()
  await expect(page.getByRole('img', { name: /kg to/ })).toHaveCount(5)
  await expect(page.getByText('past 3 months').first()).toBeVisible()
  // The card (a region named after the lift) holds the figure and its visible text.
  await expect(page.getByRole('region', { name: 'Deadlift', exact: true })).toContainText('next 115kg')
  // Base UI ToggleGroup items are <button aria-pressed>, not radios.
  await page.getByRole('group', { name: 'Chart range' }).getByRole('button', { name: 'All' }).click()
  await expect(page.getByRole('img', { name: /^Squat: 20 kg to 102.5 kg$/ })).toBeVisible()
  await expect(page.getByText('since start').first()).toBeVisible()
  await expect(page.locator('[data-drop]').first()).toBeAttached()
})
