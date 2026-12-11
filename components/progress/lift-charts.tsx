'use client'

import { useCallback, useDeferredValue, useId, useMemo, useState } from 'react'
import { LiftChartCard } from '@/components/progress/lift-chart-card'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { SEGMENTED_GROUP_CLASS, SEGMENTED_ITEM_CLASS } from '@/components/ui/segmented'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { MAIN_LIFTS, type MainLiftId } from '@/lib/domain/catalog'
import { filterRange, liftSeries, type LiftLog, type RangeKey } from '@/lib/domain/chart'

const RANGES: { value: RangeKey; label: string }[] = [
  { value: '1m', label: '1M' },
  { value: '3m', label: '3M' },
  { value: 'all', label: 'All' },
]

export function LiftCharts({
  lifts,
  latestDay,
  nextWeights,
}: {
  lifts: LiftLog
  /** The newest workout's day, across all lifts: ranges count back from it. */
  latestDay: string
  nextWeights: Record<MainLiftId, number>
}) {
  const titleId = useId()
  const [range, setRange] = useState<RangeKey>('3m')
  // The toggle shows the new range at once; the charts re-render for it in the background, so a
  // tap never waits on five charts redrawing.
  const chartRange = useDeferredValue(range)
  // The lift stays set while the dialog animates closed, so its content doesn't vanish mid-fade.
  const [openId, setOpenId] = useState<MainLiftId | null>(null)
  const [dialogOpen, setDialogOpen] = useState(false)
  const series = useMemo(() => MAIN_LIFTS.map(lift => ({ lift, all: liftSeries(lifts[lift.id]) })), [lifts])
  // A lift with no data in the current range has nothing to show.
  const cards = useMemo(
    () =>
      series
        .map(({ lift, all }) => ({ lift, points: filterRange(all, chartRange, latestDay) }))
        .filter(c => c.points.length > 0),
    [series, chartRange, latestDay],
  )
  const open = cards.find(c => c.lift.id === openId)
  const openLift = useCallback((id: MainLiftId) => {
    setOpenId(id)
    setDialogOpen(true)
  }, [])
  const selectedId = dialogOpen ? openId : null
  // Memoised so the urgent render for a range tap (only the toggle changes) skips the charts.
  const grid = useMemo(
    () =>
      cards.length === 0 ? (
        <p className="py-10 text-center text-sm text-muted-foreground">
          No data in this range
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-x-7 gap-y-10 sm:grid-cols-2 lg:grid-cols-5">
          {cards.map(({ lift, points }) => (
            <LiftChartCard
              key={lift.id}
              lift={lift}
              points={points}
              nextKg={nextWeights[lift.id]}
              selected={selectedId === lift.id}
              onToggle={() => openLift(lift.id)}
            />
          ))}
        </div>
      ),
    [cards, nextWeights, selectedId, openLift],
  )

  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <h2 id={titleId} className="mr-auto text-xl font-semibold tracking-tight">
          Lifts
        </h2>
        <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <span className="text-danger" aria-hidden>
            ▼
          </span>
          Weight drop
        </span>
        <ToggleGroup
          aria-label="Chart range"
          size="sm"
          spacing={0.5}
          className={SEGMENTED_GROUP_CLASS}
          value={[range]}
          onValueChange={(value: unknown[]) => {
            const next = value[0] as RangeKey | undefined
            if (next) setRange(next)
          }}
        >
          {RANGES.map(r => (
            <ToggleGroupItem key={r.value} value={r.value} className={`min-w-11 ${SEGMENTED_ITEM_CLASS}`}>
              {r.label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>
      {grid}
      <Dialog open={dialogOpen && open !== undefined} onOpenChange={setDialogOpen}>
        <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto p-5 sm:max-w-5xl sm:p-6">
          {open && (
            <LiftChartCard
              lift={open.lift}
              points={open.points}
              nextKg={nextWeights[open.lift.id]}
              expanded
            />
          )}
        </DialogContent>
      </Dialog>
    </section>
  )
}
