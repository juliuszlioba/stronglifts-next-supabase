import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { GarminWarning } from '@/components/garmin-warning'
import { POST } from '@/app/api/garmin/route'

vi.mock('@/lib/supabase/server', () => ({
  createClient: () => ({ auth: { getUser: async () => ({ data: {
    user: { email: 'owner@example.com', email_confirmed_at: 'confirmed' },
  } }) } }),
}))

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

async function status(code: number, owner = 'owner@example.com') {
  vi.stubEnv('GARMIN_USER_EMAIL', owner)
  vi.stubEnv('GARMIN_CONNECT_API_KEY', 'test')
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: code })))
  return POST(new Request('https://example.com/api/garmin', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'status' }),
  }))
}

it.each([401, 403])('warns the owner on token rejection %i', async code => {
  const response = await status(code)
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response))
  render(<GarminWarning />)
  expect(await screen.findByRole('alert')).toHaveTextContent('Garmin Connect rejected your API key')
})

it('does not classify a Garmin outage as an invalid key', async () => {
  expect(await (await status(503)).json()).toMatchObject({ invalidKey: false })
})

it('skips Garmin for another account', async () => {
  expect((await status(401, 'other@example.com')).status).toBe(204)
  expect(fetch).not.toHaveBeenCalled()
})
