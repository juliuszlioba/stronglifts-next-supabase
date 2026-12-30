'use client'

import { useEffect, useState } from 'react'
import { ExternalLink } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { Activity } from '@/lib/domain/garmin'

type Result = {
  link: string | null
  activities?: Activity[]
  unavailable?: boolean
  conflict?: boolean
}

async function request(id: string, action: string, activity?: string): Promise<Result | null> {
  const response = await fetch('/api/garmin', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id, action, activity }),
  })
  if (response.status === 204) return null
  if (!response.ok) throw new Error('Garmin request failed')
  return response.json()
}

export function GarminLink({ id }: { id: string }) {
  const [result, setResult] = useState<Result | null>(null)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let active = true
    request(id, 'auto').then(data => {
      if (active) setResult(data)
    }).catch(() => { if (active) setFailed(true) })
    return () => { active = false }
  }, [id])

  async function change(action: string, activity?: string) {
    setBusy(true)
    setFailed(false)
    try {
      setResult(await request(id, action, activity))
    } catch {
      setFailed(true)
    } finally {
      setBusy(false)
    }
  }

  if (!result && !failed) return null
  const link = result?.link
  const choices = result?.activities
  return (
    <section className="space-y-2 border-t pt-3 text-sm" aria-label="Garmin Connect" aria-busy={busy}>
      <div className="flex items-center justify-between gap-2">
        {link ? (
          <a className="inline-flex min-h-11 items-center gap-1 font-medium text-primary hover:underline"
            href={'https://connect.garmin.com/modern/activity/' + link} target="_blank" rel="noopener noreferrer">
            View on Garmin Connect <ExternalLink className="size-4" />
          </a>
        ) : <span className="font-medium">Garmin Connect</span>}
        <Button size="sm" variant="outline" disabled={busy} onClick={() => change('list')}>
          {busy ? 'Working…' : choices || failed || result?.unavailable ? 'Refresh' : link ? 'Edit link' : 'Link activity'}
        </Button>
      </div>
      <p role="status" className="text-muted-foreground empty:hidden">
        {failed || result?.unavailable ? 'Couldn’t update Garmin Connect. Try again.'
          : result?.conflict ? 'Already linked to another workout. Unlink it there first.'
          : choices && (choices.length ? 'Choose an activity from this day.' : 'No activities yet. Refresh after your watch syncs.')}
      </p>
      {choices && (
        <div className="max-h-40 overflow-y-auto">
          {choices.map(a => (
            <button type="button" key={a.id} disabled={busy || a.id === link}
              className="flex min-h-11 w-full items-center justify-between gap-2 rounded-md px-2 text-left hover:bg-muted disabled:opacity-60"
              onClick={() => change('link', a.id)}>
              <span className="min-w-0 truncate">{a.name || a.type.replaceAll('_', ' ')}</span>
              <span className="shrink-0 tabular-nums text-muted-foreground">{a.start.slice(11, 16)} · {a.minutes} min</span>
            </button>
          ))}
        </div>
      )}
      {link && (choices || result?.unavailable) && (
        <Button variant="ghost" disabled={busy} onClick={() => change('unlink')}>Unlink activity</Button>
      )}
    </section>
  )
}
