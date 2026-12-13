import { expect, test } from '@playwright/test'
import { signIn } from './helpers'

test('planned weights carry over; ticks survive reload; type switch keeps ticks', async ({ page }) => {
  await signIn(page)
  await page.getByRole('link', { name: 'Start workout A' }).click()
  await expect(page).toHaveURL('/workout')
  await expect(page.getByRole('button', { name: 'Adjust Squat' })).toBeVisible()
  await expect(page.getByText('102.5', { exact: false }).first()).toBeVisible()
  await page.getByRole('button', { name: 'Squat all sets' }).click()
  await page.getByRole('button', { name: 'Bench Press set 1' }).click()
  await page.reload()
  await expect(page.getByRole('button', { name: 'Squat set 5' })).toHaveAttribute('aria-pressed', 'true')
  // The type selector is a ToggleGroup of pressed buttons (see the chart range switch).
  await page.getByRole('button', { name: 'Workout B' }).click()
  await expect(page.getByRole('button', { name: 'Adjust Deadlift' })).toBeVisible()
  await page.getByRole('button', { name: 'Workout A' }).click()
  await expect(page.getByRole('button', { name: 'Bench Press set 1' })).toHaveAttribute('aria-pressed', 'true')
  await page.goto('/')
  await expect(page.getByRole('link', { name: 'Continue workout' }).first()).toBeVisible()
  await expect(page.getByText('Workout in progress')).toBeVisible()
})

test('discard returns to plan', async ({ page }) => {
  await signIn(page)
  await page.goto('/workout')
  await page.getByRole('button', { name: 'Squat set 1' }).click()
  await page.getByRole('button', { name: 'Discard workout' }).click()
  await page.getByRole('dialog', { name: 'Discard this workout?' }).getByRole('button', { name: 'Discard workout' }).click()
  await expect(page).toHaveURL('/')
  await expect(page.getByRole('link', { name: 'Start workout A' })).toBeVisible()
})
