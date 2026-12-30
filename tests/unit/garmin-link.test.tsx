import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { GarminLink } from '@/components/progress/garmin-link'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

it('opens Garmin details, changes the activity and explicitly unlinks it', async () => {
  const activities = [{ id: '42', name: 'Evening lift', start: '2026-12-30 18:00', minutes: 45 }]
  const fetchMock = vi.fn().mockResolvedValueOnce(Response.json({ link: '21' }))
    .mockResolvedValueOnce(Response.json({ link: '21', photo: 'https://garmin-connect-prod.s3.amazonaws.com/photo.jpg' }))
    .mockResolvedValueOnce(Response.json({ link: '21', activities }))
    .mockResolvedValueOnce(Response.json({ link: '42' }))
    .mockResolvedValueOnce(new Response(null, { status: 204 }))
    .mockResolvedValueOnce(Response.json({ link: '42', activities }))
    .mockResolvedValueOnce(Response.json({ link: '' }))
  vi.stubGlobal('fetch', fetchMock)
  render(<GarminLink id="workout" />)
  expect(await screen.findByRole('link')).toHaveAttribute('href', 'https://connect.garmin.com/modern/activity/21')
  expect(await screen.findByRole('img')).toHaveAttribute('src', 'https://garmin-connect-prod.s3.amazonaws.com/photo.jpg')
  fireEvent.click(screen.getByText('Edit link'))
  fireEvent.click(await screen.findByText('Evening lift'))
  fireEvent.click(await screen.findByText('Edit link'))
  expect(screen.queryByRole('img')).toBeNull()
  expect(screen.getByRole('link')).toHaveAttribute('href', 'https://connect.garmin.com/modern/activity/42')
  fireEvent.click(await screen.findByText('Unlink activity'))
  expect(await screen.findByText('Link activity')).toBeVisible()
  expect(fetchMock.mock.calls.map(call => JSON.parse(call[1].body).action))
    .toEqual(['auto', 'photo', 'list', 'link', 'photo', 'list', 'unlink'])
})
