import type { Activity } from '@/lib/domain/garmin'

export type Result = {
  invalidKey?: boolean
  link?: string | null
  photo?: string
  activities?: Activity[]
  unavailable?: boolean
  conflict?: boolean
}

export async function requestGarmin(body: { id?: string; action: string; activity?: string }, keepalive = false): Promise<Result | null> {
  const response = await fetch('/api/garmin', {
    keepalive, method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  if (response.status === 204) return null
  if (!response.ok) throw new Error('Garmin request failed')
  const result = await response.json()
  if (result.invalidKey) window.dispatchEvent(new Event('garmin-invalid-key'))
  return result
}
