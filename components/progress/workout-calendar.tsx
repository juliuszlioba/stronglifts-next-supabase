'use client'

import { useEffect, useState } from 'react'
import { ChevronLeft, ChevronRight, History } from 'lucide-react'
import { DECISION_LABEL, DECISION_TEXT_CLASS, DecisionIcon } from '@/components/decision'
import { Button } from '@/components/ui/button'
import { SessionDialog } from '@/components/progress/session-dialog'
import { shortDay } from '@/components/progress/format'
import { fetchHistoryMonth } from '@/lib/data/history'
import { localDay, monthDays, monthStart, weekDays } from '@/lib/domain/calendar'
import { ASSISTANCE, getMainLift, WORKOUT_TYPE_LABEL } from '@/lib/domain/catalog'
import { toLocalDay } from '@/lib/domain/draft'
import type { WorkoutRecord } from '@/lib/domain/types'
import { cn } from '@/lib/utils'

// The browser's date can differ from the server's. Refresh at local midnight.
function useToday() {
  const [day, setDay] = useState('')
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>
    function update() {
      const now = new Date()
      setDay(toLocalDay(now))
      const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)
      timer = setTimeout(update, midnight.getTime() - now.getTime())
    }
    update()
    return () => clearTimeout(timer)
  }, [])
  return day
}

function DayGrid({ days, workouts, selected, today, onSelect }: {
  days: string[]
  workouts: WorkoutRecord[]
  selected?: string
  today: string
  onSelect: (day: string) => void
}) {
  const week = days.length === 7
  const logged = new Set(workouts.map(w => w.day))
  return (
    <div className="grid grid-cols-7 justify-items-center gap-y-1 text-center tabular-nums">
      {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(label => (
        <span key={label} className="text-xs text-muted-foreground">{label}</span>
      ))}
      {days.map((day, i) => {
        const date = localDay(day)
        const active = selected === day
        return (
          <button
            key={day}
            type="button"
            style={i === 0 ? { gridColumnStart: (date.getDay() + 6) % 7 + 1 } : undefined}
            disabled={!logged.has(day)}
            aria-current={day === today ? 'date' : undefined}
            aria-pressed={active}
            aria-label={date.toLocaleDateString('en-US', { dateStyle: 'full' }) + (logged.has(day) ? ', workout logged' : '')}
            onClick={() => onSelect(day)}
            className={cn(
              'relative h-11 w-full max-w-11 cursor-pointer font-semibold focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default disabled:font-normal disabled:text-faint',
              week ? 'rounded-full' : 'max-w-10 rounded-xl text-sm enabled:font-bold md:h-10 pointer-coarse:h-11',
              day === today && 'ring-1 ring-line-strong ring-inset',
              active ? 'bg-primary text-primary-foreground' : 'enabled:bg-primary/10 enabled:text-primary enabled:hover:bg-primary/20',
            )}
          >
            {date.getDate()}
            {week && logged.has(day) && <span className={cn('absolute bottom-1 left-1/2 size-1.5 -translate-x-1/2 rounded-full', active ? 'bg-primary-foreground' : 'bg-primary')} />}
          </button>
        )
      })}
    </div>
  )
}

function Summary({ workout, onOpen }: { workout: WorkoutRecord; onOpen: () => void }) {
  const completed = workout.lifts.reduce((sum, lift) => sum + lift.setsDone, 0)
  const total = workout.lifts.reduce((sum, lift) => sum + lift.setsTotal, 0)
  return (
    <section className="min-w-0">
      <div className="flex items-center justify-between gap-2 text-sm text-muted-foreground">
        <span className="flex items-center gap-2"><History className="size-4" aria-hidden />{shortDay(workout.day)}</span>
        <Button variant="ghost" size="icon" aria-label="View summary" title="View summary" onClick={onOpen}>
          <ChevronRight aria-hidden />
        </Button>
      </div>
      <h3 className="text-3xl font-bold tracking-tight">{WORKOUT_TYPE_LABEL[workout.type]}</h3>
      <p className="mt-1 mb-4 text-sm text-muted-foreground">{completed} of {total} sets completed</p>
      <ul className="divide-y border-t tabular-nums">
        {workout.lifts.map(l => (
          <li key={l.liftId} className="flex items-center gap-2 py-2.5 last:pb-0 sm:gap-4">
            <div className="mr-auto font-semibold">
              {getMainLift(l.liftId).name}
              <div className="text-sm font-normal text-muted-foreground">{l.setsDone}/{l.setsTotal} sets</div>
            </div>
            <strong className="text-xl tracking-tight whitespace-nowrap">{l.weightKg} <span className="text-sm font-medium">kg</span></strong>
            <span className={DECISION_TEXT_CLASS[l.decision]}>
              <DecisionIcon decision={l.decision} className="size-5" />
              <span className="sr-only">{DECISION_LABEL[l.decision]}</span>
            </span>
          </li>
        ))}
        {workout.assistance.map(a => (
          <li key={a.exerciseId} className="flex justify-between gap-2 py-3 text-sm text-muted-foreground">
            {ASSISTANCE.find(x => x.id === a.exerciseId)?.name}
            <span>{a.setsDone}/{a.setsTotal} sets</span>
          </li>
        ))}
      </ul>
    </section>
  )
}

export function WorkoutWeeks({ workouts }: { workouts: WorkoutRecord[] }) {
  const today = useToday()
  const [picked, setPicked] = useState('')
  const [showLatest, setShowLatest] = useState(false)
  const [dialog, setDialog] = useState<WorkoutRecord | null>(null)
  const last = workouts[0]
  if (!today) return <div className="h-64 md:h-28" aria-hidden />

  const inactive = last.day < weekDays(today, -1)[0]
  const latest = inactive && showLatest
  const anchor = latest ? last.day : today
  const previous = weekDays(anchor, -1)
  const current = weekDays(anchor)
  const selected = picked >= previous[0] && picked <= current[6] ? picked : last.day
  const sessions = workouts.filter(w => w.day === picked && picked === selected)
  const label = (day: string) => localDay(day).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })

  function selectDay(day: string) {
    setPicked(day)
    const matches = workouts.filter(w => w.day === day)
    if (matches.length === 1) setDialog(matches[0])
  }

  return (
    <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
      <div className="grid gap-6 md:grid-cols-2 md:gap-8 lg:gap-10">
        {[previous, current].map((days, i) => (
          <section key={days[0]}>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-lg font-semibold">
                {latest ? (i ? 'Last active week' : 'Week before') : (i ? 'This week' : 'Last week')}
              </h2>
              <span className="text-sm text-muted-foreground">{label(days[0])} – {label(days[6])}</span>
            </div>
            <DayGrid days={days} workouts={workouts} selected={selected} today={today} onSelect={selectDay} />
          </section>
        ))}
      </div>
      {inactive && (
        <Button variant="link" className="mt-1 px-0" onClick={() => {
          setShowLatest(!latest)
          setPicked('')
        }}>
          {latest ? 'Back to this week' : 'Show last active week'}
        </Button>
      )}
      {sessions.length > 1 && (
        <div className="mt-4 grid gap-6 md:grid-cols-2" aria-live="polite">
          {sessions.map(w => <Summary key={w.id} workout={w} onOpen={() => setDialog(w)} />)}
        </div>
      )}
      {dialog && <SessionDialog workout={dialog} open onOpenChange={open => { if (!open) setDialog(null) }} />}
    </div>
  )
}

interface MonthProps {
  rows: WorkoutRecord[]
  total: number
  onOpen: (workout: WorkoutRecord) => void
}

export function WorkoutMonth({ rows, total, onOpen }: MonthProps) {
  const today = useToday()
  const [start, setStart] = useState(() => monthStart(rows[0].day))
  const complete = rows.length >= total || rows[rows.length - 1].day < start
  return (
    <div className="mt-1 grid rounded-3xl bg-card p-4 sm:p-6 md:grid-cols-2 md:grid-rows-[auto_1fr] lg:p-7">
      <div className="mb-3 flex items-center justify-between md:pr-6 lg:pr-8">
        <h2 className="text-lg font-bold tracking-tight" aria-live="polite">
          {localDay(start).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
        </h2>
        <div className="flex gap-1.5">
          <Button variant="ghost" size="icon" className="bg-muted hover:bg-surface-3" aria-label="Previous month" onClick={() => setStart(monthStart(start, -1))}><ChevronLeft /></Button>
          <Button variant="ghost" size="icon" className="bg-muted hover:bg-surface-3" aria-label="Next month" disabled={start >= monthStart(today || rows[0].day)} onClick={() => setStart(monthStart(start, 1))}><ChevronRight /></Button>
        </div>
      </div>
      <MonthBody key={start} start={start} today={today} rows={complete ? rows : null} onOpen={onOpen} />
    </div>
  )
}

function MonthBody({ start, today, rows, onOpen }: {
  start: string
  today: string
  rows: WorkoutRecord[] | null
  onOpen: MonthProps['onOpen']
}) {
  const [loaded, setLoaded] = useState<WorkoutRecord[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [picked, setPicked] = useState('')
  useEffect(() => {
    if (rows) return
    let cancelled = false
    fetchHistoryMonth(start).then(
      result => { if (!cancelled) setLoaded(result) },
      () => { if (!cancelled) setFailed(true) },
    )
    return () => { cancelled = true }
  }, [rows, start, attempt])

  if (failed && !rows) return (
    <div role="alert" className="md:row-start-2">Couldn’t load workouts. <Button variant="secondary" onClick={() => {
      setFailed(false)
      setAttempt(n => n + 1)
    }}>Try again</Button></div>
  )
  const source = rows ?? loaded
  if (!source) return <p role="status" className="md:row-start-2">Loading workouts…</p>
  const days = monthDays(start)
  const workouts = source.filter(w => days.includes(w.day))
  const selected = picked || workouts[0]?.day
  return (
    <>
      <div className="md:col-start-1 md:row-start-2 md:pr-6 lg:pr-8">
        <DayGrid days={days} workouts={workouts} selected={selected} today={today} onSelect={setPicked} />
        <p className="mt-4 flex items-center gap-2 text-sm text-muted-foreground">
          <span className="size-2 rounded-full bg-primary" />
          {workouts.length} {workouts.length === 1 ? 'workout' : 'workouts'} logged
        </p>
      </div>
      <div aria-live="polite" className="mt-5 grid content-center gap-6 border-t pt-4 md:col-start-2 md:row-span-2 md:row-start-1 md:mt-0 md:border-t-0 md:border-l md:pt-0 md:pl-6 lg:pl-8">
        {!workouts.length && <p className="text-muted-foreground">No workouts this month.</p>}
        {workouts.filter(w => w.day === selected).map(w => (
          <Summary key={w.id} workout={w} onOpen={() => onOpen(w)} />
        ))}
      </div>
    </>
  )
}
