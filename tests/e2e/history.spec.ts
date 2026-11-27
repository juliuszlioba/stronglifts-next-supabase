import { expect, test } from '@playwright/test'
import { signIn } from './helpers'

test('history paginates and opens a session', async ({ page }) => {
  await signIn(page)
  const table = page.getByRole('table')
  const loadMore = page.getByRole('button', { name: 'Load more' })
  await expect(table.getByRole('row')).toHaveCount(21) // header + 20
  await loadMore.click()
  await expect(table.getByRole('row')).toHaveCount(41)
  await loadMore.click()
  await expect(table.getByRole('row')).toHaveCount(61)
  await loadMore.click()
  await expect(table.getByRole('row')).toHaveCount(65) // header + all 64 seeded sessions
  await expect(loadMore).toHaveCount(0)

  await table.getByRole('button', { name: 'Nov 26' }).click()
  const dlg = page.getByRole('dialog', { name: 'Workout summary' })
  await expect(dlg).toContainText('Thursday, November 26, 2026')
  await expect(dlg).toContainText('102.5 kg · 4/5 sets')
  await expect(dlg).not.toContainText('reps')
})

test('the page never scrolls sideways on a 390 px phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await signIn(page)
  await expect(page.getByRole('table')).toBeVisible()
  const { scrollWidth, innerWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }))
  expect(scrollWidth).toBeLessThanOrEqual(innerWidth)
})
