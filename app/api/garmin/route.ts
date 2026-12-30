import { matchStrength, type Activity } from '@/lib/domain/garmin'
import { createClient } from '@/lib/supabase/server'

const base = 'https://personal.connectapi.garmin.com'
let cached: { token: string; until: number } | undefined

class InvalidGarminKey extends Error {}

async function accessToken(key: string, signal: AbortSignal) {
  if (!cached || cached.until <= Date.now()) {
    const response = await fetch(base + '/personalapitoken-service/personal-api/personal-api-key/token', {
      method: 'POST', headers: { Authorization: 'ApiKey ' + key }, cache: 'no-store', signal,
    })
    if (response.status === 401 || response.status === 403) throw new InvalidGarminKey()
    if (!response.ok) throw new Error('Garmin authentication failed')
    cached = { token: (await response.text()).trim(), until: Date.now() + 23 * 3600000 }
  }
  return cached.token
}

async function garmin(url: URL, key: string) {
  const signal = AbortSignal.timeout(8000)
  const send = (token: string) => fetch(url, {
    headers: { Authorization: 'Bearer ' + token }, cache: 'no-store', signal,
  })
  const token = await accessToken(key, signal)
  let response = await send(token)
  if (response.status === 401) {
    if (cached?.token === token) cached = undefined
    response = await send(await accessToken(key, signal))
  }
  if (!response.ok) throw new Error('Garmin request failed')
  return response
}

async function search(day: string, key: string): Promise<Activity[]> {
  const url = new URL('/activitylist-service/activities/search/activities', base)
  url.search = new URLSearchParams({ startDate: day, endDate: day }).toString()
  const response = await garmin(url, key)
  const rows: {
    activityId: number; activityName: string; startTimeLocal: string
    activityType: { typeKey: string }; duration: number
  }[] = await response.json()
  return rows.map(a => ({
    id: String(a.activityId), name: a.activityName, start: a.startTimeLocal,
    type: a.activityType.typeKey, minutes: Math.round(a.duration / 60),
  }))
}

export async function POST(request: Request) {
  const key = process.env.GARMIN_CONNECT_API_KEY
  const owner = process.env.GARMIN_USER_EMAIL
  if (!key || !owner) return new Response(null, { status: 204 })
  if (request.headers.get('content-type') !== 'application/json') return new Response(null, { status: 415 })
  const db = await createClient()
  const { data: { user } } = await db.auth.getUser()
  if (!user?.email_confirmed_at || user.email?.toLowerCase() !== owner.toLowerCase()) return new Response(null, { status: 204 })
  const body = await request.json().catch(() => null)
  if (body?.action === 'status') {
    try {
      await accessToken(key, AbortSignal.timeout(8000))
      return Response.json({ invalidKey: false })
    } catch (error) {
      return Response.json({ invalidKey: error instanceof InvalidGarminKey, unavailable: true })
    }
  }
  if (typeof body?.id !== 'string') return new Response(null, { status: 400 })
  const { data: workout, error } = await db.from('workouts').select('day, garmin_activity_id')
    .eq('id', body.id).eq('user_id', user.id).single()
  if (error) return new Response(null, { status: 500 })
  const current = workout.garmin_activity_id
  if (body.action === 'photo') {
    if (!current || current !== body.activity) return new Response(null, { status: 204 })
    try {
      // The list's hasImages flag can be false even for activities with photos.
      const response = await garmin(new URL('/activity-service/activity/' + current, base), key)
      const details = await response.json()
      const image = details.metadataDTO?.activityImages?.[0]
      const photo = image?.mediumUrl || image?.url
      if (photo && new URL(photo).origin === 'https://garmin-connect-prod.s3.amazonaws.com') {
        return Response.json({ link: current, photo }, { headers: { 'Cache-Control': 'private, no-store' } })
      }
    } catch (error) {
      if (error instanceof InvalidGarminKey) return Response.json({ link: current, invalidKey: true })
      // Photos are optional and should never interrupt the summary.
    }
    return new Response(null, { status: 204 })
  }
  if (body.action === 'auto' && current !== null) return Response.json({ link: current })

  let activities: Activity[] = []
  if (body.action !== 'unlink') {
    try {
      activities = await search(workout.day, key)
    } catch (error) {
      return Response.json({ link: current, unavailable: true, invalidKey: error instanceof InvalidGarminKey })
    }
  }
  if (body.action === 'list') return Response.json({ link: current, activities })
  const auto = body.action === 'auto'
  const link = auto ? matchStrength(workout.day, activities)
    : body.action === 'unlink' ? '' : activities.find(a => a.id === body.activity)?.id
  if (link === undefined) return new Response(null, { status: 400 })
  if (link === null) return Response.json({ link, activities })

  let update = db.from('workouts').update({ garmin_activity_id: link }).eq('id', body.id).eq('user_id', user.id)
  // A delayed watch sync must never overwrite a manual decision.
  if (auto) update = update.is('garmin_activity_id', null)
  const result = await update.select('garmin_activity_id').maybeSingle()
  if (result.error?.code === '23505') return Response.json({ link: current, conflict: true, activities })
  if (result.error) return new Response(null, { status: 500 })
  if (!result.data) {
    const { data } = await db.from('workouts').select('garmin_activity_id').eq('id', body.id).single()
    return Response.json({ link: data?.garmin_activity_id })
  }
  return Response.json({ link })
}
