'use client'

import * as React from 'react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { PlateBar } from '@/components/weight/plate-bar'
import { WEIGHT_STEPS } from '@/lib/domain/catalog'
import { clampWeight } from '@/lib/domain/progression'

function stepLabel(step: number): string {
  // U+2212 minus sign, not a hyphen.
  return step < 0 ? `−${Math.abs(step)}` : `+${step}`
}

/**
 * `trigger` is rendered as the dialog trigger via Base UI's `render` prop, so it
 * keeps its own children and accessible name. Pass a native `<button>` or `<Button>`.
 */
export function AdjustWeightDialog({
  liftName,
  weightKg,
  onChange,
  trigger,
}: {
  liftName: string
  weightKg: number
  onChange: (kg: number) => void
  trigger: React.ReactElement
}) {
  const down = WEIGHT_STEPS.filter(s => s < 0)
  const up = WEIGHT_STEPS.filter(s => s > 0)
  const stepButton = (step: number) => (
    <Button
      key={step}
      type="button"
      variant="outline"
      className="h-11 min-w-12 text-base tabular-nums"
      onClick={() => onChange(clampWeight(weightKg + step))}
    >
      {stepLabel(step)}
    </Button>
  )

  return (
    <Dialog>
      <DialogTrigger render={trigger} />
      <DialogContent showCloseButton={false}>
        <DialogHeader>
          <DialogTitle>Adjust weight</DialogTitle>
          <DialogDescription>
            Adjust the weight for <strong className="font-medium text-foreground">{liftName}</strong>.
          </DialogDescription>
        </DialogHeader>
        <div className="flex items-center justify-between gap-2">
          <div className="flex gap-2">{down.map(stepButton)}</div>
          <output aria-live="polite" className="text-2xl font-semibold whitespace-nowrap tabular-nums">
            {weightKg} kg
          </output>
          <div className="flex gap-2">{up.map(stepButton)}</div>
        </div>
        <PlateBar weightKg={weightKg} />
        <DialogFooter>
          <DialogClose render={<Button type="button" className="h-11 sm:min-w-24" />}>Done</DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
