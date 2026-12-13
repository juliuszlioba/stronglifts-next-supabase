'use client'

import { Minus, Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { SEGMENTED_GROUP_CLASS, SEGMENTED_ITEM_CLASS } from '@/components/ui/segmented'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { DECISION_LABEL, DECISION_TEXT_CLASS, DecisionIcon } from '@/components/decision'
import type { Decision } from '@/lib/domain/catalog'
import { cn } from '@/lib/utils'

/**
 * Pieces shared by the dialogs that review a workout (Review workout, Edit last workout),
 * drawn in the same vocabulary as the Last workout list and the workout screen.
 */

const DECISIONS: Decision[] = ['reduce', 'keep', 'increase']

/** The page's segmented track, sunk one step below the dialog surface so it still reads as a well. */
export const WELL_CLASS = cn(SEGMENTED_GROUP_CLASS, 'bg-background')

const STEP_BUTTON_CLASS = 'size-9 rounded-[7px] text-muted-foreground hover:bg-surface-3 hover:text-foreground'

/** Sets as on the workout screen: solid lime when done, an empty ring when not. The text is for screen readers. */
export function SetRings({ done, total, className }: { done: number; total: number; className?: string }) {
  return (
    <span className={cn('flex items-center gap-1', className)}>
      {Array.from({ length: total }, (_, i) => (
        <span
          key={i}
          aria-hidden
          className={cn(
            'size-2.5 rounded-full border-[1.5px] transition-colors forced-colors:forced-color-adjust-none forced-colors:border-[CanvasText]',
            // High contrast mode drops background colours: fill done sets with a system colour so they still read as done.
            i < done ? 'border-primary bg-primary forced-colors:bg-[CanvasText]' : 'border-line-strong',
          )}
        />
      ))}
      <span className="sr-only">
        {done}/{total} sets
      </span>
    </span>
  )
}

export function SetsStepper({
  name,
  done,
  total,
  disabled,
  className,
  onChange,
}: {
  name: string
  done: number
  total: number
  disabled: boolean
  className?: string
  onChange: (done: number) => void
}) {
  return (
    <div
      className={cn('flex shrink-0 items-center justify-between', WELL_CLASS, className)}
      role="group"
      aria-label={`${name} sets`}
    >
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className={STEP_BUTTON_CLASS}
        aria-label={`${name} one set fewer`}
        disabled={disabled || done <= 0}
        onClick={() => onChange(done - 1)}
      >
        <Minus aria-hidden />
      </Button>
      <output aria-live="polite" className="px-1.5">
        <SetRings done={done} total={total} />
      </output>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className={STEP_BUTTON_CLASS}
        aria-label={`${name} one set more`}
        disabled={disabled || done >= total}
        onClick={() => onChange(done + 1)}
      >
        <Plus aria-hidden />
      </Button>
    </div>
  )
}

/** Only the selected decision shows its colour and icon. */
export function DecisionPicker({
  name,
  value,
  disabled,
  className,
  onChange,
}: {
  name: string
  value: Decision
  disabled: boolean
  className?: string
  onChange: (decision: Decision) => void
}) {
  return (
    <ToggleGroup
      aria-label={`${name} decision`}
      spacing={0.5}
      className={cn(WELL_CLASS, className)}
      value={[value]}
      disabled={disabled}
      onValueChange={(next: unknown[]) => {
        // Clicking the selected item would empty the group: keep exactly one selected.
        const picked = next[0] as Decision | undefined
        if (picked && picked !== value) onChange(picked)
      }}
    >
      {DECISIONS.map(decision => (
        <ToggleGroupItem
          key={decision}
          value={decision}
          className={cn(SEGMENTED_ITEM_CLASS, 'flex-1 px-1 text-[13px]')}
        >
          <span className={cn('inline-flex items-center gap-0.5', value === decision && DECISION_TEXT_CLASS[decision])}>
            {value === decision && <DecisionIcon decision={decision} className="size-3" />}
            {DECISION_LABEL[decision]}
          </span>
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}
