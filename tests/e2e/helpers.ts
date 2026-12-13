import { execSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { expect, type Page } from '@playwright/test'
import { createClient } from '@supabase/supabase-js'

if (existsSync('.env.local')) process.loadEnvFile('.env.local')

export const EMAIL = 'me@example.com'
export const PASSWORD = 'password'

/** Recreates the local database from migrations + seed.sql. */
export function resetDb(): void {
  execSync('pnpm supabase db reset', { stdio: 'inherit' })
}

/** Deletes the test user's server draft and clears the page's localStorage. */
export async function resetDraft(page: Page): Promise<void> {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  )
  const { data, error } = await supabase.auth.signInWithPassword({ email: EMAIL, password: PASSWORD })
  if (error) throw error
  const { error: deleteError } = await supabase.from('drafts').delete().eq('user_id', data.user.id)
  if (deleteError) throw deleteError
  await supabase.auth.signOut()
  await page.evaluate(() => localStorage.clear())
}

/** Signs in through the login form with no draft anywhere, then waits for the app shell. */
export async function signIn(page: Page): Promise<void> {
  await page.goto('/login')
  await resetDraft(page)
  await submitLogin(page)
}

export async function submitLogin(page: Page): Promise<void> {
  await page.getByLabel('Email', { exact: true }).fill(EMAIL)
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page).toHaveURL('/')
  await expect(page.getByRole('link', { name: /^(Start workout|Continue workout)$/ })).toBeVisible()
}
