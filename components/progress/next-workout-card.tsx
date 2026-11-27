'use client'

import { useId, useState } from 'react'
import Link from 'next/link'
import { ChevronRight, RotateCcw } from 'lucide-react'
import { toast } from 'sonner'
import { Button, buttonVariants } from '@/components/ui/button'
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Spinner } from '@/components/ui/spinner'
import { AdjustWeightDialog } from '@/components/weight/adjust-weight-dialog'
import { WORKOUT_TYPE_LABEL, liftsFor, type WorkoutType } from '@/lib/domain/catalog'
import { differsFromPlan, isInProgress } from '@/lib/domain/draft'
import type { Plan } from '@/lib/domain/types'
import type { DraftSync } from '@/lib/draft/use-draft-sync'
import { cn } from '@/lib/utils'

const START_LABEL: Record<WorkoutType, string> = {
  workout_a: 'Start Workout A',
  workout_b: 'Start Workout B',
  workout_c: 'Start Custom workout',
}

export function NextWorkoutCard({
  plan,
  sync,
  showStart = true,
}: {
  plan: Plan
  sync: DraftSync
  /** False when the welcome card already offers "Start Workout A". */
  showStart?: boolean
}) {
  const titleId = useId()
  const [resetting, setResetting] = useState(false)
  const { draft, persisted, dispatch, discard, syncState } = sync
  const inProgress = isInProgress(draft)
  const canReset = persisted && !inProgress && differsFromPlan(draft, plan)

  async function reset() {
    setResetting(true)
    try {
      await discard()
    } catch {
      toast.error("Couldn't reset — try again")
    } finally {
      setResetting(false)
    }
  }

  return (
    <section aria-labelledby={titleId}>
      <Card className="h-full gap-3">
        <CardHeader className="flex min-h-10 flex-wrap items-center gap-2">
          <CardTitle id={titleId} className="mr-auto flex flex-col gap-0.5">
            <span className="eyebrow">Next</span>{' '}
            <span className="text-xl font-semibold tracking-tight whitespace-nowrap">{WORKOUT_TYPE_LABEL[draft.type]}</span>
          </CardTitle>
          {syncState === 'error' && (
            <span className="flex items-center" title="Not synced">
              <span className="size-2 rounded-full bg-warning" aria-hidden />
              <span className="sr-only">Not synced</span>
            </span>
          )}
          {inProgress && (
            <span className="rounded-full bg-primary/12 px-2.5 py-1 text-xs font-medium text-primary">
              Workout in progress
            </span>
          )}
        </CardHeader>
        <CardContent>
          <ul className="-mx-3 flex flex-col">
            {liftsFor(draft.type).map(lift => {
              const entry = draft.lifts[lift.id]
              const adjusted = entry.weightKg !== plan.weights[lift.id]
              return (
                <li key={lift.id}>
                  <AdjustWeightDialog
                    liftName={lift.name}
                    weightKg={entry.weightKg}
                    onChange={kg => dispatch({ kind: 'setWeight', liftId: lift.id, weightKg: kg })}
                    trigger={
                      <Button
                        variant="ghost"
                        className="group/row h-15 w-full justify-between gap-3 rounded-xl px-3 text-base font-normal hover:bg-muted dark:hover:bg-muted"
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          <span className="truncate">{lift.name}</span>
                          {adjusted && <span className="size-1.5 shrink-0 rounded-full bg-primary" aria-hidden />}
                        </span>{' '}
                        <span className="flex items-center gap-3">
                          <span className="whitespace-nowrap">
                            <span className="font-mono text-2xl font-semibold tracking-tight tabular-nums">{entry.weightKg}</span>{' '}
                            <span className="text-sm font-medium text-muted-foreground">kg</span>
                          </span>
                          <ChevronRight
                            className="text-faint transition-transform group-hover/row:translate-x-0.5 group-hover/row:text-muted-foreground"
                            aria-hidden
                          />
                        </span>
                      </Button>
                    }
                  />
                </li>
              )
            })}
          </ul>
        </CardContent>
        {(showStart || inProgress || canReset) && (
          <CardFooter className="mt-auto flex-wrap gap-2 pt-2">
            {(showStart || inProgress) && (
              <Link href="/workout" className={cn(buttonVariants({ size: 'lg' }), 'w-full px-5 text-[15px] sm:w-auto')}>
                {inProgress ? 'Continue' : START_LABEL[draft.type]}
              </Link>
            )}
            {canReset && (
              <Button variant="ghost" size="lg" className="w-full px-3 text-[15px] text-muted-foreground sm:w-auto" onClick={reset} disabled={resetting}>
                {resetting ? (
                  <Spinner aria-hidden role={undefined} aria-label={undefined} />
                ) : (
                  <RotateCcw aria-hidden />
                )}
                Reset to plan
              </Button>
            )}
          </CardFooter>
        )}
      </Card>
    </section>
  )
}
