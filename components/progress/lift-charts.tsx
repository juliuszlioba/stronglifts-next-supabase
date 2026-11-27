'use client'

import { useId, useMemo, useState } from 'react'
import { LiftChartCard } from '@/components/progress/lift-chart-card'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { MAIN_LIFTS, type MainLiftId } from '@/lib/domain/catalog'
import { filterRange, liftSeries, type RangeKey } from '@/lib/domain/chart'
import type { WorkoutRecord } from '@/lib/domain/types'

const RANGES: { value: RangeKey; label: string }[] = [
  { value: '1m', label: '1M' },
  { value: '3m', label: '3M' },
  { value: 'all', label: 'All' },
]

export function LiftCharts({
  history,
  nextWeights,
}: {
  history: WorkoutRecord[]
  nextWeights: Record<MainLiftId, number>
}) {
  const titleId = useId()
  const [range, setRange] = useState<RangeKey>('3m')
  const series = useMemo(() => MAIN_LIFTS.map(lift => ({ lift, all: liftSeries(history, lift.id) })), [history])
  const latestDay = history[0]?.day
  const cards = series
    .map(({ lift, all }) => ({ lift, points: filterRange(all, range, latestDay) }))
    .filter(c => c.points.length > 0)

  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <h2 id={titleId} className="mr-auto text-lg font-semibold">
          Lifts
        </h2>
        <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <span className="text-red-500" aria-hidden>
            ▼
          </span>
          Weight drop
        </span>
        <ToggleGroup
          aria-label="Chart range"
          variant="outline"
          size="sm"
          spacing={0}
          value={[range]}
          onValueChange={(value: unknown[]) => {
            const next = value[0] as RangeKey | undefined
            if (next) setRange(next)
          }}
        >
          {RANGES.map(r => (
            <ToggleGroupItem key={r.value} value={r.value} className="min-w-11 aria-pressed:text-primary">
              {r.label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>
      {cards.length === 0 ? (
        <p className="rounded-xl py-10 text-center text-sm text-muted-foreground ring-1 ring-foreground/10">
          No data in this range
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {cards.map(({ lift, points }) => (
            <LiftChartCard key={lift.id} lift={lift} points={points} range={range} nextKg={nextWeights[lift.id]} />
          ))}
        </div>
      )}
    </section>
  )
}
