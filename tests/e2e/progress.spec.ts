import { expect, test } from '@playwright/test'
import { signIn } from './helpers'

test('next card shows plan from history', async ({ page }) => {
  await signIn(page)
  const next = page.getByRole('region', { name: /Up next/ })
  await expect(next).toContainText('Workout A')
  await expect(next).toContainText('3 lifts · 15 sets')
  for (const [n, w] of [['Squat', '102.5'], ['Bench Press', '47.5'], ['Barbell Row', '52.5']])
    await expect(next.getByRole('button', { name: `${n} ${w} kg` })).toBeVisible()
  await expect(next.getByRole('link', { name: 'Start workout A' })).toBeVisible()
  const last = page.getByRole('region', { name: /Last workout/ })
  await expect(last).toContainText('Workout B')
  await expect(last).toContainText('9 of 11 sets completed')
  await expect(last).toContainText('4/5 sets')
  await expect(last).toContainText('0/1 sets')
  await expect(page.getByRole('heading', { name: 'Lifts' })).toBeVisible()
  await expect(page.getByRole('table')).toHaveCount(0)
  await last.getByRole('link', { name: 'View history' }).click()
  await expect(page).toHaveURL('/history')
  await expect(page.getByRole('heading', { name: 'History' })).toBeInViewport()
})

test('adjusted weight survives reload and reset to plan', async ({ page }) => {
  await signIn(page)
  await page.getByRole('button', { name: 'Bench Press 47.5 kg' }).click()
  await page.getByRole('button', { name: '+2.5' }).click()
  await page.getByRole('button', { name: 'Done' }).click()
  await page.waitForTimeout(1200) // > debounce
  await page.evaluate(() => localStorage.clear()) // prove it came from the server
  await page.reload()
  await expect(page.getByRole('button', { name: 'Bench Press 50 kg' })).toBeVisible()
  await page.getByRole('button', { name: 'Reset to plan' }).click()
  await expect(page.getByRole('button', { name: 'Bench Press 47.5 kg' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Reset to plan' })).toBeHidden()
  await page.reload()
  await expect(page.getByRole('button', { name: 'Bench Press 47.5 kg' })).toBeVisible()
})
