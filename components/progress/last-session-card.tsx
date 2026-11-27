import { useId } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { DECISION_LABEL, DECISION_PILL_CLASS, DECISION_TEXT_CLASS } from '@/components/decision'
import { ASSISTANCE, WORKOUT_TYPE_LABEL, getMainLift } from '@/lib/domain/catalog'
import type { WorkoutRecord } from '@/lib/domain/types'
import { cn } from '@/lib/utils'

/** "2026-11-26" → "Thu, Nov 26", read as a local calendar date. */
function shortDay(day: string): string {
  const [y, m, d] = day.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })
}

export function LastSessionCard({ workout }: { workout: WorkoutRecord }) {
  const titleId = useId()
  const assistance = workout.assistance
    .map(a => `${ASSISTANCE.find(x => x.id === a.exerciseId)?.name ?? a.exerciseId} ${a.setsDone}/${a.setsTotal} sets`)
    .join(' · ')

  return (
    <section aria-labelledby={titleId}>
      <Card className="h-full">
        <CardHeader className="min-h-7">
          <CardTitle id={titleId} className="text-lg font-semibold">
            <span className="text-muted-foreground">Last session · {shortDay(workout.day)} ·</span>{' '}
            <span className="whitespace-nowrap">{WORKOUT_TYPE_LABEL[workout.type]}</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="flex flex-col divide-y divide-border">
            {workout.lifts.map(entry => (
              <li
                key={entry.liftId}
                className="grid h-12 grid-cols-[1fr_auto_auto_auto] items-center gap-x-2.5 text-[15px] sm:gap-x-4 sm:text-base"
              >
                <span className="truncate">{getMainLift(entry.liftId).name}</span>
                <span className={cn('text-right font-semibold tabular-nums', DECISION_TEXT_CLASS[entry.decision])}>
                  {entry.weightKg} <span className="text-sm font-normal opacity-70">kg</span>
                </span>
                <span className="text-right text-sm text-muted-foreground tabular-nums">
                  {entry.setsDone}/{entry.setsTotal} sets
                </span>
                <span
                  className={cn(
                    'w-17 rounded-full sm:w-20 py-0.5 text-center text-xs font-medium',
                    DECISION_PILL_CLASS[entry.decision],
                  )}
                >
                  {DECISION_LABEL[entry.decision]}
                </span>
              </li>
            ))}
          </ul>
          {assistance && <p className="border-t pt-3 text-sm text-muted-foreground">{assistance}</p>}
        </CardContent>
      </Card>
    </section>
  )
}
