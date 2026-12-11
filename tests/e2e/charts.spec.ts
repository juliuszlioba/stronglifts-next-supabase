import { expect, test } from '@playwright/test'
import { signIn } from './helpers'

test('charts per lift, range switch, drop markers', async ({ page }) => {
  await signIn(page)
  await expect(page.getByRole('img', { name: /^Squat: .* kg to 102.5 kg$/ })).toBeVisible()
  await expect(page.getByRole('img', { name: /kg to/ })).toHaveCount(5)
  // The card (an article named after the lift) holds the figure and its visible text.
  await expect(page.getByRole('article', { name: 'Deadlift', exact: true })).toContainText('Next 115 kg · same weight')
  // Base UI ToggleGroup items are <button aria-pressed>, not radios.
  await page.getByRole('group', { name: 'Chart range' }).getByRole('button', { name: 'All' }).click()
  await expect(page.getByRole('img', { name: /^Squat: 20 kg to 102.5 kg$/ })).toBeVisible()
  await expect(page.locator('[data-drop]').first()).toBeAttached()
})

test('clicking a lift opens its chart in a dialog; close and Escape hide it', async ({ page }) => {
  await signIn(page)
  const dialog = page.getByRole('dialog')
  await page.getByRole('img', { name: /^Squat: / }).click()
  await expect(dialog).toBeVisible()
  await expect(dialog.getByRole('heading', { name: 'Squat' })).toBeVisible()
  await expect(dialog.getByRole('img', { name: /^Squat: / })).toBeVisible()
  await dialog.getByRole('button', { name: 'Close' }).click()
  await expect(dialog).toHaveCount(0)
  // Keyboard path: the lift name is a button.
  await page.getByRole('button', { name: 'Deadlift', exact: true }).click()
  await expect(dialog.getByRole('heading', { name: 'Deadlift' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
})
