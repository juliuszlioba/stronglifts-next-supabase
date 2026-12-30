import { expect, test } from '@playwright/test'
import { signIn, submitLogin } from './helpers'

test('session details and workout controls fit a 320 px phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 844 })
  await page.goto('/login')
  await submitLogin(page)
  await page.getByRole('link', { name: 'History', exact: true }).click()
  await expect(page.getByRole('table')).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await page.getByRole('table').getByRole('button', { name: 'Nov 26' }).click()
  const dialog = page.getByRole('dialog', { name: 'Workout summary' })
  await expect(dialog.getByText('Overhead Press')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  for (const name of ['Squat', 'Overhead Press', 'Deadlift']) {
    const label = dialog.getByText(name, { exact: true })
    expect(await label.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
  }
  await page.goto('/workout')
  const allSets = page.getByRole('button', { name: 'Squat all sets' })
  await expect(allSets).toBeVisible()
  const fits = await allSets.evaluate(button => {
    const row = button.parentElement!
    const first = row.firstElementChild!.getBoundingClientRect()
    return row.scrollWidth <= row.clientWidth && first.top === button.getBoundingClientRect().top
  })
  expect(fits).toBe(true)
})

test('history paginates and opens a session', async ({ page }) => {
  await signIn(page)
  await page.getByRole('link', { name: 'History', exact: true }).click()
  await expect(page).toHaveURL('/history')
  await expect(page.getByRole('heading', { name: 'Lifts' })).toHaveCount(0)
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
  await page.goto('/history')
  await expect(page.getByRole('table')).toBeVisible()
  const { scrollWidth, innerWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }))
  expect(scrollWidth).toBeLessThanOrEqual(innerWidth)
})
