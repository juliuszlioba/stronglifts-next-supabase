'use client'

import { useEffect, useState } from 'react'
import { requestGarmin } from '@/lib/data/garmin'

export function GarminWarning() {
  const [invalid, setInvalid] = useState(false)
  useEffect(() => {
    const warn = () => setInvalid(true)
    window.addEventListener('garmin-invalid-key', warn)
    void requestGarmin({ action: 'status' }).catch(() => {}) // Offline is not a rejected key.
    return () => window.removeEventListener('garmin-invalid-key', warn)
  }, [])

  if (!invalid) return null
  return (
    <div role="alert" className="mx-auto mb-4 max-w-6xl px-4 sm:px-6">
      <p className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm">
        <strong>Garmin Connect rejected your API key.</strong> It may have expired.
        Generate a new personal API key in Garmin Connect, update <code className="break-all">GARMIN_CONNECT_API_KEY</code> and
        restart or redeploy the app. You can still save workouts.
      </p>
    </div>
  )
}
