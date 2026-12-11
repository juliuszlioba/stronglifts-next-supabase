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
import { SEGMENTED_ITEM_CLASS } from '@/components/ui/segmented'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { PlateBar } from '@/components/weight/plate-bar'
import { WELL_CLASS } from '@/components/session-rows'
import { WEIGHT_STEPS } from '@/lib/domain/catalog'
import { MAX_PLATE_OPTIONS, platesPerSide, type MaxPlateKg } from '@/lib/domain/plates'
import { useMaxPlate } from '@/lib/plates/use-max-plate'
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
  const [maxPlateKg, setMaxPlateKg] = useMaxPlate()
  const maxPlateLabelId = React.useId()
  const plates = platesPerSide(weightKg, maxPlateKg)
  const stepButton = (step: number) => (
    <Button
      key={step}
      type="button"
      variant="outline"
      className="h-12 font-mono text-base tabular-nums"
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
        <output
          aria-live="polite"
          className="block text-center font-mono text-[56px] leading-none font-semibold tracking-tighter whitespace-nowrap tabular-nums"
        >
          {weightKg}
          {/* The space lives in the small span so it stays narrow. */}
          <span className="font-sans text-lg font-medium tracking-normal text-muted-foreground"> kg</span>
        </output>
        <div className="grid grid-cols-4 gap-2">{WEIGHT_STEPS.map(stepButton)}</div>
        <div className="flex flex-col gap-2">
          <PlateBar plates={plates} />
          <div className="flex items-center justify-between gap-3">
            <p className="font-mono text-xs text-muted-foreground tabular-nums">
              {plates.length > 0 ? `${plates.join(' + ')} kg per side` : 'Empty bar'}
            </p>
            <div className="flex shrink-0 items-center gap-2">
              {/* The visible text names the group, so the accessible name matches what is on screen. */}
              <span id={maxPlateLabelId} className="text-xs text-muted-foreground">
                Max plate
              </span>
              <ToggleGroup
                aria-labelledby={maxPlateLabelId}
                size="sm"
                spacing={0.5}
                className={WELL_CLASS}
                value={[String(maxPlateKg)]}
                onValueChange={(next: unknown[]) => {
                  // Clicking the selected item would empty the group: keep exactly one selected.
                  const picked = Number(next[0]) as MaxPlateKg
                  if (picked) setMaxPlateKg(picked)
                }}
              >
                {MAX_PLATE_OPTIONS.map(kg => (
                  <ToggleGroupItem
                    key={kg}
                    value={String(kg)}
                    aria-label={`${kg} kg`}
                    className={`min-w-11 font-mono tabular-nums ${SEGMENTED_ITEM_CLASS}`}
                  >
                    {kg}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
            </div>
          </div>
        </div>
        <DialogFooter>
          <DialogClose render={<Button type="button" size="lg" className="w-full sm:min-w-24" />}>Done</DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
