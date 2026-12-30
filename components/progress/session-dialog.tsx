'use client'

import { GarminLink } from './garmin-link'
import { DECISION_LABEL, DECISION_TEXT_CLASS, DecisionIcon } from '@/components/decision'
import { WeightFigure } from '@/components/weight/weight-figure'
import { workoutDescription } from '@/components/progress/format'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Separator } from '@/components/ui/separator'
import { ASSISTANCE, getMainLift } from '@/lib/domain/catalog'
import type { WorkoutRecord } from '@/lib/domain/types'
import { cn } from '@/lib/utils'

export function SessionDialog({
  workout,
  open,
  onOpenChange,
  onGarminChange,
}: {
  workout: WorkoutRecord
  onGarminChange?: (link: string) => void
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Workout summary</DialogTitle>
          <DialogDescription>{workoutDescription(workout)}</DialogDescription>
        </DialogHeader>
        <ul className="flex flex-col divide-y divide-border">
          {workout.lifts.map(entry => (
            <li
              key={entry.liftId}
              className="grid min-h-11 grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1 py-1.5 text-sm leading-tight min-[400px]:grid-cols-[1fr_auto_auto]"
            >
              <span className="text-base font-medium">{getMainLift(entry.liftId).name}</span>
              <span className="tabular-nums max-[400px]:row-start-2 min-[400px]:text-right">
                <WeightFigure size="inline" weightKg={entry.weightKg} decision={entry.decision} />
                <span className="text-muted-foreground">
                  {' · '}
                  {entry.setsDone}/{entry.setsTotal} sets
                </span>
              </span>
              <span
                className={cn(
                  'flex w-20 items-center justify-center gap-1 rounded-full bg-current/12 py-0.5 text-xs font-medium max-[400px]:col-start-2 max-[400px]:row-span-2 max-[400px]:row-start-1',
                  DECISION_TEXT_CLASS[entry.decision],
                )}
              >
                <DecisionIcon decision={entry.decision} className="size-3" />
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
        {open && <GarminLink key={workout.id} id={workout.id} onLinkChange={onGarminChange} />}
      </DialogContent>
    </Dialog>
  )
}
