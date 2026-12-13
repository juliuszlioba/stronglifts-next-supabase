'use client'

import { useId, useState } from 'react'
import Link from 'next/link'
import { ChevronRight, RotateCcw } from 'lucide-react'
import { toast } from 'sonner'
import { Button, buttonVariants } from '@/components/ui/button'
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

  const lifts = liftsFor(draft.type)
  const sets = lifts.reduce((sum, lift) => sum + lift.sets, 0)

  return (
    <section aria-labelledby={titleId} className="flex min-w-0 flex-col rounded-[2rem] bg-primary p-5 text-primary-foreground lg:p-6">
      <div className="flex min-h-6 flex-wrap items-center gap-2 font-semibold">
        <span className="mr-auto" aria-hidden>Up Next</span>
        {syncState === 'error' && <span className="text-sm">Not synced</span>}
        {inProgress && <span className="text-sm">Workout in progress</span>}
      </div>
      <h2 id={titleId} className="mt-1 text-4xl leading-11 font-bold tracking-tight lg:text-[44px] lg:leading-12">
        <span className="sr-only">Up Next: </span>
        {WORKOUT_TYPE_LABEL[draft.type]}
      </h2>
      <p className="mt-1 leading-6">{lifts.length} lifts · {sets} sets</p>
      <ul className="mt-4 divide-y divide-primary-foreground/30 border-t border-primary-foreground/30 lg:mt-5">
        {lifts.map(lift => {
          const entry = draft.lifts[lift.id]
          const adjusted = entry.weightKg !== plan.weights[lift.id]
          return (
            <li key={lift.id} className="h-15 lg:h-16">
              <AdjustWeightDialog
                liftName={lift.name}
                weightKg={entry.weightKg}
                onChange={kg => dispatch({ kind: 'setWeight', liftId: lift.id, weightKg: kg })}
                trigger={
                  <Button
                    variant="ghost"
                    className="group/row h-full w-full cursor-pointer justify-between gap-2 rounded-none border-0 px-0 text-base font-semibold hover:bg-transparent hover:text-primary-foreground focus-visible:ring-black/60 focus-visible:ring-inset lg:text-lg dark:hover:bg-transparent"
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <span className="truncate">{lift.name}</span>
                      {adjusted && <span className="size-1.5 shrink-0 rounded-full bg-primary-foreground" aria-hidden />}
                    </span>{' '}
                    <span className="-ml-2 flex items-center gap-3 rounded-xl py-1.5 pl-2 transition-colors group-hover/row:bg-black/10 group-focus-visible/row:bg-black/10">
                      <span className="whitespace-nowrap">
                        <span className="text-2xl font-semibold tracking-tight tabular-nums">{entry.weightKg}</span>{' '}
                        <span className="text-sm font-medium lg:text-base">kg</span>
                        {/* The dot's meaning, for screen readers: "Squat 105 kg, adjusted". */}
                        {adjusted && <span className="sr-only">, adjusted</span>}
                      </span>
                      <ChevronRight
                        className="transition-transform motion-safe:group-hover/row:translate-x-0.5"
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
      {(showStart || inProgress || canReset) && (
        <div className="mt-auto flex flex-wrap gap-2 pt-4">
          {(showStart || inProgress) && (
            <Link
              href="/workout"
              className={cn(
                buttonVariants(),
                'h-13 w-full rounded-xl bg-primary-foreground text-base text-primary hover:bg-primary-foreground/85 focus-visible:ring-primary-foreground/40',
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
    </section>
  )
}
