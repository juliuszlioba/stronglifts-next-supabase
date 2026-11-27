'use client'

import { Info, Weight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Toggle } from '@/components/ui/toggle'
import { AdjustWeightDialog } from '@/components/weight/adjust-weight-dialog'
import type { MainLift } from '@/lib/domain/catalog'
import type { DraftAction, DraftLift } from '@/lib/domain/draft'
import { cn } from '@/lib/utils'

/** A 44 px set toggle; pressed is lime with dark text. */
export const SET_TOGGLE_CLASS =
  'h-11 min-w-11 rounded-full border border-input text-base font-semibold tabular-nums text-muted-foreground hover:bg-muted aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground aria-pressed:hover:bg-primary/90'

export function TechniqueLink({ name, url }: { name: string; url: string }) {
  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      aria-label={`${name} technique`}
      className="-my-2 flex size-11 shrink-0 items-center justify-center rounded-md text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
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
            <Button variant="outline" size="icon" aria-label={`Adjust ${lift.name}`} className="size-11 shrink-0">
              <Weight className="size-5" aria-hidden />
            </Button>
          }
        />
        <p className="flex min-w-0 flex-1 items-baseline gap-2">
          <span className="whitespace-nowrap tabular-nums">
            <span className="text-xl font-semibold">{state.weightKg}</span>
            <span className="text-sm text-muted-foreground">kg</span>
          </span>
          <span className="truncate text-base">{lift.name}</span>
        </p>
        <TechniqueLink name={lift.name} url={lift.url} />
      </div>
      <div className="flex items-center gap-2">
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
          className={cn(SET_TOGGLE_CLASS, 'ml-auto rounded-md px-3 text-sm')}
        >
          {lift.sets}×{lift.reps}
        </Toggle>
      </div>
    </li>
  )
}
