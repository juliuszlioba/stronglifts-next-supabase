import { MAIN_LIFTS, type Decision, type MainLiftId } from '@/lib/domain/catalog'
import type { WorkoutRecord } from '@/lib/domain/types'

export type RangeKey = '1m' | '3m' | 'all'

export interface LiftPoint {
  day: string
  /** Local-midnight epoch ms of `day`. */
  t: number
  weightKg: number
  setsDone: number
  setsTotal: number
  decision: Decision
  drop: boolean
}

const DAY_MS = 86_400_000
const RANGE_DAYS: Record<Exclude<RangeKey, 'all'>, number> = { '1m': 30, '3m': 90 }
const Y_STEPS = [2.5, 5, 10, 20, 25, 50, 100] as const
const MIN_SPAN = 5

/** Parses YYYY-MM-DD as a local calendar date (never UTC). */
function parseLocalDay(day: string): Date {
  const [y, m, d] = day.split('-').map(Number)
  return new Date(y, m - 1, d)
}

function formatLocalDay(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

/**
 * One lift's sessions, oldest first, as parallel columns: entry i is `day[i]`, `weightKg[i]` and
 * so on. Columns rather than one object per session keep the key names out of the page payload,
 * which carries every session the user ever logged.
 */
export interface LiftColumns {
  day: string[]
  weightKg: number[]
  setsDone: number[]
  setsTotal: number[]
  decision: Decision[]
}

export type LiftLog = Record<MainLiftId, LiftColumns>

function emptyColumns(): LiftColumns {
  return { day: [], weightKg: [], setsDone: [], setsTotal: [], decision: [] }
}

/** Every session's main lift entries, without the rest of each workout. */
export function liftLog(history: WorkoutRecord[]): LiftLog {
  const sessions = history.toSorted(
    (a, b) => a.day.localeCompare(b.day) || a.createdAt.localeCompare(b.createdAt),
  )
  const log = Object.fromEntries(MAIN_LIFTS.map(l => [l.id, emptyColumns()])) as LiftLog
  for (const w of sessions) {
    for (const entry of w.lifts) {
      const c = log[entry.liftId]
      c.day.push(w.day)
      c.weightKg.push(entry.weightKg)
      c.setsDone.push(entry.setsDone)
      c.setsTotal.push(entry.setsTotal)
      c.decision.push(entry.decision)
    }
  }
  return log
}

/**
 * Chart points for one lift, oldest first. `t` is computed here, in the browser's time zone,
 * rather than on the server.
 */
export function liftSeries(c: LiftColumns): LiftPoint[] {
  return c.day.map((day, i) => ({
    day,
    t: parseLocalDay(day).getTime(),
    weightKg: c.weightKg[i],
    setsDone: c.setsDone[i],
    setsTotal: c.setsTotal[i],
    decision: c.decision[i],
    drop: i > 0 && c.weightKg[i] < c.weightKg[i - 1],
  }))
}

/** Keeps points within 30/90 days of `latestDay` (the newest workout across all lifts). */
export function filterRange(
  points: LiftPoint[],
  range: RangeKey,
  latestDay: string | undefined,
): LiftPoint[] {
  if (range === 'all' || latestDay === undefined) return points
  const cutoff = parseLocalDay(latestDay)
  cutoff.setDate(cutoff.getDate() - RANGE_DAYS[range])
  const from = formatLocalDay(cutoff)
  return points.filter(p => p.day >= from)
}

/** Round y-axis domain and ticks (spec §8). */
export function yAxis(values: number[]): { domain: [number, number]; ticks: number[] } {
  if (values.length === 0) values = [0]
  const min = Math.min(...values)
  const max = Math.max(...values)
  // Count intervals *after* rounding the ends outwards, so the result never exceeds 3 intervals
  // (4 ticks). Steps beyond the spec's list only kick in for spans over ~300 kg.
  const intervals = (s: number) =>
    Math.max(Math.ceil(max / s) - Math.floor(min / s), Math.ceil(MIN_SPAN / s))
  const step = [...Y_STEPS, 200, 250, 500].find(s => intervals(s) <= 3) ?? 500
  let lo = Math.floor(min / step) * step
  let hi = Math.ceil(max / step) * step
  // Keep at least 3 round ticks. max === min pads both ends, as the spec says; a span narrower
  // than one step after rounding (e.g. [100, 101] → [100, 102.5]) gets one more step on top.
  if (lo === hi) {
    lo -= step
    hi += step
  } else if (hi - lo < 2 * step) {
    hi += step
  }
  const ticks: number[] = []
  const count = Math.round((hi - lo) / step)
  for (let i = 0; i <= count; i++) ticks.push(lo + i * step)
  return { domain: [lo, hi], ticks }
}

/** Time domain for the x-axis; a single point is stretched over one day. */
export function xDomain(points: LiftPoint[]): [number, number] {
  if (points.length === 0) return [0, DAY_MS]
  const first = points[0].t
  const last = points[points.length - 1].t
  return last > first ? [first, last] : [first, first + DAY_MS]
}
