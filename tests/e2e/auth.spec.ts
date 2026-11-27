import { expect, test } from '@playwright/test'
import { resetDraft } from './helpers'

test('redirects to login, signs in, signs out', async ({ page }) => {
  await page.goto('/')
  await expect(page).toHaveURL(/\/login$/)
  await resetDraft(page)
  await page.getByPlaceholder('email').fill('me@example.com')
  await page.getByPlaceholder('password').fill('wrong')
  await page.getByRole('button', { name: 'Sign in' }).click()
  // Scoped to the form: Next's route announcer is also role="alert".
  await expect(page.locator('form').getByRole('alert')).toBeVisible()
  await page.getByPlaceholder('password').fill('password')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page).toHaveURL('/')
  await expect(page.getByRole('link', { name: 'Start workout', exact: true })).toBeVisible()
  await page.goto('/login')
  await expect(page).toHaveURL('/') // signed-in user bounced from /login
  await page.getByRole('button', { name: 'Sign out' }).click()
  await expect(page).toHaveURL(/\/login$/)
})

test('robots and manifest', async ({ request }) => {
  expect(await (await request.get('/robots.txt')).text()).toContain('Disallow: /')
  expect(await (await request.get('/manifest.webmanifest')).json()).toMatchObject({
    name: 'Stronglifts',
    display: 'standalone',
  })
})
