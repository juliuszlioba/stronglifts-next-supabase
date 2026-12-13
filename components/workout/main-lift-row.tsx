'use client'

import { Info, Pencil } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { WeightFigure } from '@/components/weight/weight-figure'
import { Toggle } from '@/components/ui/toggle'
import { AdjustWeightDialog } from '@/components/weight/adjust-weight-dialog'
import type { MainLift } from '@/lib/domain/catalog'
import type { DraftAction, DraftLift } from '@/lib/domain/draft'
import { cn } from '@/lib/utils'

/** A 46 px set toggle: an empty ring while the set is still to do, solid lime once done. */
export const SET_TOGGLE_CLASS =
  'h-11.5 min-w-11.5 rounded-full border-[1.5px] border-line-strong text-base font-semibold tabular-nums text-muted-foreground transition-[background-color,border-color,color,transform] hover:border-muted-foreground hover:bg-muted motion-safe:active:scale-94 aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground aria-pressed:hover:bg-primary/90'

/** The "all sets" toggle: quiet text until every set is done. */
export const ALL_SETS_CLASS = 'ml-auto rounded-[10px] border-transparent px-3 text-[13px] text-faint hover:border-transparent'

export function TechniqueLink({ name, url }: { name: string; url: string }) {
  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      aria-label={`${name} technique`}
      className="-my-2 flex size-11 shrink-0 items-center justify-center rounded-md text-faint outline-hidden hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <Info className="size-4" aria-hidden />
    </a>
  )
}

export function MainLiftRow({
  lift,
  state,
  onAction,
}: {
  lift: MainLift
  state: DraftLift
  onAction: (action: DraftAction) => void
}) {
  const allDone = state.done.every(Boolean)
  return (
    <li className="flex flex-col gap-3 py-4">
      <div className="flex items-center gap-3">
        <AdjustWeightDialog
          liftName={lift.name}
          weightKg={state.weightKg}
          onChange={kg => onAction({ kind: 'setWeight', liftId: lift.id, weightKg: kg })}
          trigger={
            <Button
              variant="outline"
              size="md"
              aria-label={`Adjust ${lift.name}`}
              className="bg-card pr-2.5 hover:bg-muted"
            >
              <WeightFigure weightKg={state.weightKg} />
              <Pencil className="size-3.5 text-faint" aria-hidden />
            </Button>
          }
        />
        <p className="min-w-0 flex-1 truncate text-base font-medium">{lift.name}</p>
        <TechniqueLink name={lift.name} url={lift.url} />
      </div>
      <div className="flex flex-wrap items-center gap-2 max-[348px]:gap-1 max-[348px]:[&>button]:size-11 max-[348px]:[&>button]:min-w-11 max-[348px]:[&>button]:px-0">
        {state.done.map((done, i) => (
          <Toggle
            key={i}
            aria-label={`${lift.name} set ${i + 1}`}
            pressed={done}
            onPressedChange={() => onAction({ kind: 'toggleSet', exerciseId: lift.id, index: i })}
            className={SET_TOGGLE_CLASS}
          >
            {lift.reps}
          </Toggle>
        ))}
        <Toggle
          aria-label={`${lift.name} all sets`}
          pressed={allDone}
          onPressedChange={() => onAction({ kind: 'toggleAllSets', liftId: lift.id })}
          className={cn(SET_TOGGLE_CLASS, ALL_SETS_CLASS)}
        >
          {lift.sets}×{lift.reps}
        </Toggle>
      </div>
    </li>
  )
}
