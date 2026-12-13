/**
 * Captures the README screenshots: each scene is shot at desktop and phone size, then both are
 * composed side by side into docs/screenshots/<scene>.png.
 *
 * Needs the local stack with the seed loaded (`pnpm supabase db reset`) and `pnpm dev` running.
 * Usage: pnpm screenshots [scene...]   (no names shoots every scene)
 */
import { mkdirSync, readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { chromium, devices, type Browser, type Page } from '@playwright/test'
import { createClient } from '@supabase/supabase-js'

process.loadEnvFile('.env.local')

const BASE = process.env.SCREENSHOT_BASE_URL ?? 'http://localhost:3000'
const EMAIL = 'me@example.com'
const PASSWORD = 'password'
const OUT = 'docs/screenshots'
const TMP = join(OUT, '.raw')

type Scene = { name: string; auth: boolean; run: (page: Page) => Promise<void> }

const scenes: Scene[] = [
  {
    name: 'login',
    auth: false,
    run: async page => {
      await page.goto(`${BASE}/login`)
      await page.getByLabel('Email').waitFor()
    },
  },
  {
    name: 'progress',
    auth: true,
    run: async page => {
      await page.goto(BASE)
      await page.getByRole('img', { name: /^Squat: / }).waitFor()
    },
  },
  {
    name: 'workout',
    auth: true,
    run: async page => {
      await page.goto(`${BASE}/workout`)
      await page.getByRole('button', { name: 'Squat all sets' }).click()
      for (const n of [1, 2, 3]) await page.getByRole('button', { name: `Bench Press set ${n}` }).click()
    },
  },
  {
    name: 'summary',
    auth: true,
    run: async page => {
      await page.goto(`${BASE}/workout`)
      await page.getByRole('button', { name: 'Squat all sets' }).click()
      await page.getByRole('button', { name: 'Bench Press all sets' }).click()
      for (const n of [1, 2, 3, 4]) await page.getByRole('button', { name: `Barbell Row set ${n}` }).click()
      await page.getByRole('button', { name: 'Finish' }).click()
      await page.getByRole('dialog', { name: 'Review workout' }).waitFor()
    },
  },
  {
    name: 'plates',
    auth: true,
    run: async page => {
      await page.goto(`${BASE}/workout`)
      await page.getByRole('button', { name: 'Adjust Squat' }).click()
      await page.getByRole('dialog').waitFor()
    },
  },
  {
    name: 'chart',
    auth: true,
    run: async page => {
      await page.goto(BASE)
      await page.getByRole('button', { name: 'Squat', exact: true }).click()
      await page.getByRole('dialog').getByRole('img', { name: /^Squat: / }).waitFor()
    },
  },
]

const viewports = {
  desktop: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 },
  mobile: { ...devices['Pixel 7'], viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 },
}

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
  { auth: { persistSession: false, autoRefreshToken: false } },
)

/** Removes the server draft so every scene starts from the plan. */
async function deleteDraft(): Promise<void> {
  const { data, error } = await supabase.auth.signInWithPassword({ email: EMAIL, password: PASSWORD })
  if (error) throw error
  const { error: deleteError } = await supabase.from('drafts').delete().eq('user_id', data.user.id)
  if (deleteError) throw deleteError
}

async function shoot(browser: Browser, scene: Scene, kind: keyof typeof viewports): Promise<string> {
  await deleteDraft()
  const context = await browser.newContext({ ...viewports[kind], colorScheme: 'dark', reducedMotion: 'reduce' })
  const page = await context.newPage()
  if (scene.auth) {
    await page.goto(`${BASE}/login`)
    await page.getByLabel('Email').fill(EMAIL)
    await page.getByLabel('Password', { exact: true }).fill(PASSWORD)
    await page.getByRole('button', { name: 'Sign in' }).click()
    await page.waitForURL(`${BASE}/`)
  }
  await scene.run(page)
  await page.mouse.move(0, 0) // drop hover states and chart tooltips
  await page.addStyleTag({ content: 'nextjs-portal { display: none !important; }' }) // dev-mode badge
  await page.waitForTimeout(1000) // let charts, set ticks and dialogs settle
  const file = join(TMP, `${scene.name}-${kind}.png`)
  await page.screenshot({ path: file, animations: 'disabled' })
  await context.close()
  return file
}

/** Lays the desktop shot and the phone shot side by side on one canvas. */
async function compose(browser: Browser, name: string, desktop: string, mobile: string): Promise<void> {
  const src = (f: string) => `data:image/png;base64,${readFileSync(f).toString('base64')}`
  const page = await browser.newPage({ viewport: { width: 1600, height: 800 }, deviceScaleFactor: 1 })
  await page.setContent(`<!doctype html>
    <style>
      html, body { margin: 0; background: transparent; }
      .stage { display: inline-flex; align-items: center; gap: 40px; padding: 40px;
        background: radial-gradient(120% 120% at 0% 0%, #23262b 0%, #121316 60%); border-radius: 24px; }
      img { display: block; border-radius: 14px; border: 1px solid #2d3036;
        box-shadow: 0 30px 60px -20px rgba(0,0,0,.6); }
      .desktop { width: 1120px; }
      .mobile { width: 300px; border-radius: 28px; border: 6px solid #2a2d33; }
    </style>
    <div class="stage"><img class="desktop" src="${src(desktop)}"><img class="mobile" src="${src(mobile)}"></div>`)
  await page.evaluate(() => Promise.all([...document.images].map(i => i.decode())))
  await page.locator('.stage').screenshot({ path: join(OUT, `${name}.png`), omitBackground: true })
  await page.close()
}

async function main(): Promise<void> {
  mkdirSync(TMP, { recursive: true })
  const browser = await chromium.launch()
  try {
    const only = process.argv.slice(2)
    for (const scene of scenes.filter(s => only.length === 0 || only.includes(s.name))) {
      const desktop = await shoot(browser, scene, 'desktop')
      const mobile = await shoot(browser, scene, 'mobile')
      await compose(browser, scene.name, desktop, mobile)
      console.log(`✓ ${scene.name}`)
    }
  } finally {
    await browser.close()
    await deleteDraft()
    rmSync(TMP, { recursive: true, force: true })
  }
}

main().catch(err => {
  console.error(err)
  process.exit(1)
})
