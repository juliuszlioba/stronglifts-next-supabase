'use client'

import { useId, useState } from 'react'
import Link from 'next/link'
import { ChevronRight, RotateCcw } from 'lucide-react'
import { toast } from 'sonner'
import { Button, buttonVariants } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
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
      <Card className="h-full gap-0 py-0">
        {/* Lime slab, like the login card: the workout name and its main action sit together on top. */}
        <div className="bg-primary px-6 pt-5 pb-6 text-primary-foreground">
          <div className="flex min-h-6 items-center gap-2 text-[13px] font-semibold">
            <span className="mr-auto" aria-hidden>
              Next
            </span>
            {syncState === 'error' && (
              <span className="rounded-full border border-primary-foreground/30 px-2.5 py-0.5 text-xs">Not synced</span>
            )}
            {inProgress && (
              <span className="rounded-full bg-primary-foreground px-2.5 py-0.5 text-xs text-primary">Workout in progress</span>
            )}
          </div>
          <h2 id={titleId} className="mt-6 text-[38px] leading-none font-extrabold tracking-[-0.045em]">
            <span className="sr-only">Next: </span>
            {WORKOUT_TYPE_LABEL[draft.type]}
          </h2>
          {(showStart || inProgress || canReset) && (
            <div className="mt-5 flex flex-wrap gap-2">
              {(showStart || inProgress) && (
                <Link
                  href="/workout"
                  className={cn(
                    buttonVariants({ size: 'lg' }),
                    'w-full bg-primary-foreground px-5 text-[15px] text-primary hover:bg-primary-foreground/85 focus-visible:ring-primary-foreground/40 sm:w-auto',
                  )}
                >
                  {inProgress ? 'Continue' : START_LABEL[draft.type]}
                </Link>
              )}
              {canReset && (
                <Button
                  variant="ghost"
                  size="lg"
                  className="w-full px-3 text-[15px] text-primary-foreground/75 hover:bg-primary-foreground/10 hover:text-primary-foreground sm:w-auto dark:hover:bg-primary-foreground/10"
                  onClick={reset}
                  disabled={resetting}
                >
                  {resetting ? (
                    <Spinner aria-hidden role={undefined} aria-label={undefined} />
                  ) : (
                    <RotateCcw aria-hidden />
                  )}
                  Reset to plan
                </Button>
              )}
            </div>
          )}
        </div>
        <ul className="flex flex-col p-3">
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
                          {/* The dot's meaning, for screen readers: "Squat 105 kg, adjusted". */}
                          {adjusted && <span className="sr-only">, adjusted</span>}
                        </span>
                        <ChevronRight
                          className="text-faint transition-[color,translate] group-hover/row:text-muted-foreground motion-safe:group-hover/row:translate-x-0.5"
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
      </Card>
    </section>
  )
}
