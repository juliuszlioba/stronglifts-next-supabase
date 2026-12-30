'use client'

import { useId, useState } from 'react'
import { toast } from 'sonner'
import { DECISION_LABEL, DECISION_TEXT_CLASS, DecisionIcon } from '@/components/decision'
import { WorkoutMonth } from '@/components/progress/workout-calendar'
import { SessionDialog } from '@/components/progress/session-dialog'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { fetchHistoryPage } from '@/lib/data/history'
import { MAIN_LIFTS, WORKOUT_TYPE_LABEL, type WorkoutType } from '@/lib/domain/catalog'
import type { WorkoutRecord } from '@/lib/domain/types'
import { cn } from '@/lib/utils'

const HEAD = 'eyebrow h-9 text-faint'
/** Badge letter per type; the full name ("Workout A") stays the accessible name. */
const TYPE_LETTER: Record<WorkoutType, string> = { workout_a: 'A', workout_b: 'B', workout_c: 'C' }

/** "2026-11-26" → "Nov 26", read as a local calendar date. */
function shortDate(day: string): string {
  const [y, m, d] = day.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

export function HistoryTable({ recent, total }: { recent: WorkoutRecord[]; total: number }) {
  const titleId = useId()
  // Older pages fetched with "Load more". A refresh after editing or deleting the last workout
  // replaces `recent`; rows it now holds too are dropped here, so none shows twice.
  const [older, setOlder] = useState<WorkoutRecord[]>([])
  const [loading, setLoading] = useState(false)
  // Kept after closing so the dialog can animate out with its content.
  const [selected, setSelected] = useState<WorkoutRecord | null>(null)
  const [open, setOpen] = useState(false)
  const [links, setLinks] = useState<Record<string, string>>({})
  const recentIds = new Set(recent.map(w => w.id))
  const rows = [...recent, ...older.filter(w => !recentIds.has(w.id))]

  async function loadMore() {
    const last = rows[rows.length - 1]
    if (!last || loading) return
    setLoading(true)
    try {
      const page = await fetchHistoryPage(last)
      setOlder(prev => [...prev, ...page])
    } catch (error) {
      console.error('loading history failed', error)
      toast.error("Couldn't load more workouts — try again")
    } finally {
      setLoading(false)
    }
  }

  function openSession(workout: WorkoutRecord) {
    setSelected(workout)
    setOpen(true)
  }

  return (
    // Not a named section: the table's scroll container below is the region named "History".
    <section className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 id={titleId} className="text-xl font-semibold tracking-tight">
          History
        </h1>
        <span className="eyebrow">{total} {total === 1 ? 'workout' : 'workouts'}</span>
      </div>
      {total === 0 ? (
        <p className="text-sm text-muted-foreground">Your workouts will appear here after you save them.</p>
      ) : (
        <div className="flex flex-col gap-4">
          <WorkoutMonth rows={rows} total={total} onOpen={openSession} />
          <Table className="tabular-nums" regionLabelledBy={titleId}>
            <TableHeader>
              <TableRow className="border-line-strong hover:bg-transparent">
                <TableHead className={HEAD}>Date</TableHead>
                <TableHead className={HEAD}>Type</TableHead>
                {MAIN_LIFTS.map(l => (
                  <TableHead key={l.id} className={cn(HEAD, 'text-right')}>
                    <abbr title={l.name} className="no-underline">
                      {l.short}
                    </abbr>
                  </TableHead>
                ))}
                <TableHead className={cn(HEAD, 'text-center')}>Acc</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map(workout => {
                const activity = links[workout.id] ?? workout.garminActivityId
                const accDone = workout.assistance.some(a => a.setsDone > 0)
                return (
                  <TableRow key={workout.id} className="h-11 cursor-pointer hover:bg-card" onClick={() => openSession(workout)}>
                    <TableCell className="py-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="-ml-2.5"
                        onClick={e => {
                          e.stopPropagation()
                          openSession(workout)
                        }}
                      >
                        {shortDate(workout.day)}
                      </Button>
                      {activity && (
                        <a
                          href={`https://connect.garmin.com/modern/activity/${activity}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`View ${shortDate(workout.day)} workout on Garmin Connect`}
                          title="View on Garmin Connect"
                          className="inline-flex size-8 items-center justify-center rounded-md align-middle text-primary hover:bg-muted"
                          onClick={event => event.stopPropagation()}
                        >
                          <svg viewBox="0 0 24 16" className="w-4" fill="#007cc3" aria-hidden="true">
                            <path d="M10.8 1.2Q12-.4 13.2 1.2L23 14Q24 15.5 22 15.5H2Q0 15.5 1 14Z" />
                          </svg>
                        </a>
                      )}
                    </TableCell>
                    <TableCell>
                      <span
                        role="img"
                        aria-label={WORKOUT_TYPE_LABEL[workout.type]}
                        title={WORKOUT_TYPE_LABEL[workout.type]}
                        className="inline-flex size-6 items-center justify-center rounded-md bg-primary/12 text-xs font-semibold text-primary"
                      >
                        {TYPE_LETTER[workout.type]}
                      </span>
                    </TableCell>
                    {MAIN_LIFTS.map(l => {
                      const entry = workout.lifts.find(e => e.liftId === l.id)
                      return (
                        <TableCell
                          key={l.id}
                          className={cn(
                            'text-right',
                            entry ? cn('font-semibold', DECISION_TEXT_CLASS[entry.decision]) : 'text-faint',
                          )}
                        >
                          {entry ? (
                            <>
                              {entry.weightKg}
                              {/* The colour is backed by a shape and by text, so the decision never rests on colour alone. */}
                              <DecisionIcon decision={entry.decision} className="inline-block size-3 align-middle" />
                              <span className="sr-only">, {DECISION_LABEL[entry.decision]}</span>
                            </>
                          ) : (
                            '–'
                          )}
                        </TableCell>
                      )
                    })}
                    <TableCell
                      className={cn('text-center', accDone ? 'font-semibold text-primary' : 'text-faint')}
                    >
                      {accDone ? '+' : '–'}
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
          {rows.length < total && (
            <Button variant="outline" size="lg" className="self-center" onClick={loadMore} disabled={loading}>
              {loading && <Spinner aria-hidden role={undefined} aria-label={undefined} />}
              Load more
            </Button>
          )}
        </div>
      )}
      {selected && (
        <SessionDialog
          workout={selected}
          open={open}
          onOpenChange={setOpen}
          onGarminChange={link => setLinks(prev => ({ ...prev, [selected.id]: link }))}
        />
      )}
    </section>
  )
}
