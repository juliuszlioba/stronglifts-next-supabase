'use client'

import { useId, useState } from 'react'
import { DECISION_TEXT_CLASS } from '@/components/decision'
import { SessionDialog } from '@/components/progress/session-dialog'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { MAIN_LIFTS, WORKOUT_TYPE_LABEL } from '@/lib/domain/catalog'
import type { WorkoutRecord } from '@/lib/domain/types'
import { cn } from '@/lib/utils'

const PAGE_SIZE = 20

/** "2026-11-26" → "Nov 26", read as a local calendar date. */
function shortDate(day: string): string {
  const [y, m, d] = day.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

export function HistoryTable({ history }: { history: WorkoutRecord[] }) {
  const titleId = useId()
  const [shown, setShown] = useState(PAGE_SIZE)
  // Kept after closing so the dialog can animate out with its content.
  const [selected, setSelected] = useState<WorkoutRecord | null>(null)
  const [open, setOpen] = useState(false)
  const rows = history.slice(0, shown)

  function openSession(workout: WorkoutRecord) {
    setSelected(workout)
    setOpen(true)
  }

  return (
    <section aria-labelledby={titleId}>
      <Card>
        <CardHeader>
          <CardTitle id={titleId} className="text-lg font-semibold">
            History
          </CardTitle>
        </CardHeader>
        {/* The Table component scrolls sideways inside the card, so the page never does. */}
        <CardContent className="flex flex-col gap-3">
          <Table className="tabular-nums">
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Date</TableHead>
                <TableHead>Type</TableHead>
                {MAIN_LIFTS.map(l => (
                  <TableHead key={l.id} className="text-right">
                    <abbr title={l.name} className="no-underline">
                      {l.short}
                    </abbr>
                  </TableHead>
                ))}
                <TableHead className="text-center">Acc</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map(workout => {
                const accDone = workout.assistance.some(a => a.setsDone > 0)
                return (
                  <TableRow key={workout.id} className="cursor-pointer" onClick={() => openSession(workout)}>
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
                    </TableCell>
                    <TableCell className="text-muted-foreground">{WORKOUT_TYPE_LABEL[workout.type]}</TableCell>
                    {MAIN_LIFTS.map(l => {
                      const entry = workout.lifts.find(e => e.liftId === l.id)
                      return (
                        <TableCell
                          key={l.id}
                          className={cn(
                            'text-right',
                            entry ? cn('font-semibold', DECISION_TEXT_CLASS[entry.decision]) : 'text-muted-foreground',
                          )}
                        >
                          {entry ? entry.weightKg : '–'}
                        </TableCell>
                      )
                    })}
                    <TableCell
                      className={cn('text-center', accDone ? 'font-semibold text-primary' : 'text-muted-foreground')}
                    >
                      {accDone ? '+' : '–'}
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
          {shown < history.length && (
            <Button variant="outline" className="self-center" onClick={() => setShown(n => n + PAGE_SIZE)}>
              Load more
            </Button>
          )}
        </CardContent>
      </Card>
      {selected && <SessionDialog workout={selected} open={open} onOpenChange={setOpen} />}
    </section>
  )
}
