'use client'

import { useId } from 'react'
import dynamic from 'next/dynamic'
import { Maximize2 } from 'lucide-react'
import { DECISION_TEXT_CLASS, DecisionIcon } from '@/components/decision'
import { WeightFigure } from '@/components/weight/weight-figure'
import { DialogTitle } from '@/components/ui/dialog'
import type { MainLift } from '@/lib/domain/catalog'
import type { LiftPoint } from '@/lib/domain/chart'
import { cn } from '@/lib/utils'

// recharts is the largest library on the page and the graph is decoration under numbers that are
// already server-rendered, so it loads after the page, in the browser only. The placeholder has
// the graph's height, so nothing moves when it arrives.
const Graph = dynamic(() => import('@/components/progress/lift-chart-graph'), {
  ssr: false,
  loading: GraphPlaceholder,
})

function GraphPlaceholder() {
  return <div className="h-36 w-full" />
}

/** How the next session's weight differs from the last one: "+2.5 kg", "−5 kg", "same weight". */
function formatStep(kg: number): string {
  if (kg > 0) return `+${kg} kg`
  if (kg < 0) return `−${Math.abs(kg)} kg`
  return 'same weight'
}

export function LiftChartCard({
  lift,
  points,
  nextKg,
  expanded = false,
  selected = false,
  onToggle,
}: {
  lift: MainLift
  points: LiftPoint[]
  nextKg: number
  /** Taller view with a y-axis and more dates, shown inside the chart dialog. */
  expanded?: boolean
  /** The compact card whose expanded view is open. */
  selected?: boolean
  onToggle?: () => void
}) {
  const reactId = useId()
  const titleId = `${reactId}-title`

  const first = points[0]
  const last = points[points.length - 1]
  const step = nextKg - last.weightKg
  const direction = step > 0 ? 'increase' : step < 0 ? 'reduce' : 'keep'

  return (
    <article
      aria-labelledby={titleId}
      data-expanded={expanded || undefined}
      onClick={expanded ? undefined : onToggle}
      className={cn(
        'group flex min-w-0 flex-col gap-1',
        !expanded && lift.id === 'squat' && 'sm:col-span-full',
        onToggle && !expanded && 'cursor-pointer',
      )}
    >
      {/* No card: the text sits on the page and the graph runs the full width of its column. */}
      {expanded ? (
        // The dialog supplies the close button, so leave room for it on the right.
        <DialogTitle id={titleId} className="truncate pr-10">
          {lift.name}
        </DialogTitle>
      ) : (
        <h3
          id={titleId}
          className={`min-w-0 truncate text-sm font-medium ${selected ? 'text-primary' : 'text-muted-foreground'}`}
        >
          {onToggle ? (
            // Keyboard path; a mouse click anywhere on the card bubbles to the section.
            <button
              type="button"
              aria-haspopup="dialog"
              className="inline-flex max-w-full items-center gap-1.5 rounded-sm outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="truncate">{lift.name}</span>
              <Maximize2
                aria-hidden
                className="size-3 shrink-0 opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100"
              />
            </button>
          ) : (
            lift.name
          )}
        </h3>
      )}
      <WeightFigure weightKg={last.weightKg} size={expanded ? 'expanded' : 'chart'} />
      <p className="mt-1 text-xs tabular-nums">
        <span className={DECISION_TEXT_CLASS[direction]}>
          <DecisionIcon decision={direction} className="mr-0.5 inline-block size-3 align-middle" />
          Next {nextKg} kg
        </span>
        <span className="text-muted-foreground"> · {formatStep(step)}</span>
      </p>
      <div role="img" aria-label={`${lift.name}: ${first.weightKg} kg to ${last.weightKg} kg`} className="mt-auto pt-3">
        <Graph points={points} expanded={expanded} />
      </div>
    </article>
  )
}
