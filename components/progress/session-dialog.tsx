'use client'

import { DECISION_LABEL, DECISION_PILL_CLASS, DECISION_TEXT_CLASS } from '@/components/decision'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Separator } from '@/components/ui/separator'
import { ASSISTANCE, getMainLift } from '@/lib/domain/catalog'
import type { WorkoutRecord } from '@/lib/domain/types'
import { cn } from '@/lib/utils'

/** "2026-11-26" → "Thursday, November 26, 2026", read as a local calendar date. */
function longDay(day: string): string {
  const [y, m, d] = day.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  })
}

export function SessionDialog({
  workout,
  open,
  onOpenChange,
}: {
  workout: WorkoutRecord
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="text-lg font-semibold">Workout summary</DialogTitle>
          <DialogDescription>{longDay(workout.day)}</DialogDescription>
        </DialogHeader>
        <ul className="flex flex-col divide-y divide-border">
          {workout.lifts.map(entry => (
            <li
              key={entry.liftId}
              className="grid min-h-11 grid-cols-[1fr_auto_auto] items-center gap-x-3 py-1.5 text-[15px] leading-tight"
            >
              <span className="min-w-0">{getMainLift(entry.liftId).name}</span>
              <span className="text-right tabular-nums">
                <span className={cn('font-semibold', DECISION_TEXT_CLASS[entry.decision])}>{entry.weightKg} kg</span>
                <span className="text-muted-foreground">
                  {' · '}
                  {entry.setsDone}/{entry.setsTotal} sets
                </span>
              </span>
              <span
                className={cn(
                  'w-20 rounded-full py-0.5 text-center text-xs font-medium',
                  DECISION_PILL_CLASS[entry.decision],
                )}
              >
                {DECISION_LABEL[entry.decision]}
              </span>
            </li>
          ))}
        </ul>
        {workout.assistance.length > 0 && (
          <>
            <Separator />
            <ul className="flex flex-col gap-2 text-sm text-muted-foreground">
              {workout.assistance.map(a => (
                <li key={a.exerciseId} className="tabular-nums">
                  {ASSISTANCE.find(x => x.id === a.exerciseId)?.name ?? a.exerciseId} {a.setsDone}/{a.setsTotal} sets
                </li>
              ))}
            </ul>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
