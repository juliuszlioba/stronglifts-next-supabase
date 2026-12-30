'use client'

import { useEffect, useEffectEvent, useState } from 'react'
import Image from 'next/image'
import { ExternalLink } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { Activity } from '@/lib/domain/garmin'

type Result = {
  link: string | null
  photo?: string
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

function GarminPhoto({ id, activity }: { id: string; activity: string }) {
  const [photo, setPhoto] = useState<string>()
  useEffect(() => {
    let active = true
    request(id, 'photo', activity).then(data => {
      if (active && data?.photo) setPhoto(data.photo)
    }).catch(() => {}) // Keep the summary usable offline.
    return () => { active = false }
  }, [id, activity])

  if (!photo) return null
  return (
    <div className="relative aspect-square w-full overflow-hidden rounded-lg bg-muted">
      <Image src={photo} alt="Workout photo from Garmin Connect" fill unoptimized
        className="object-contain" referrerPolicy="no-referrer" onError={() => setPhoto(undefined)} />
    </div>
  )
}

export function GarminLink({ id, onLinkChange }: { id: string; onLinkChange?: (link: string) => void }) {
  const reportMatch = useEffectEvent((link: string) => onLinkChange?.(link))
  const [result, setResult] = useState<Result | null>(null)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let active = true
    request(id, 'auto').then(data => {
      if (!active) return
      setResult(data)
      if (data?.link != null) reportMatch(data.link)
    }).catch(() => { if (active) setFailed(true) })
    return () => { active = false }
  }, [id])

  async function change(action: string, activity?: string) {
    setBusy(true)
    setFailed(false)
    try {
      const data = await request(id, action, activity)
      setResult(data)
      if (data?.link != null) onLinkChange?.(data.link)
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
      {link && <GarminPhoto key={link} id={id} activity={link} />}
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
