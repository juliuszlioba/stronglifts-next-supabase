'use client'

import { useId, type ReactElement } from 'react'
import { Maximize2 } from 'lucide-react'
import { Area, AreaChart, CartesianGrid, ReferenceDot, XAxis, YAxis } from 'recharts'
import { ChartContainer, ChartTooltip, type ChartConfig } from '@/components/ui/chart'
import { DialogTitle } from '@/components/ui/dialog'
import type { MainLift } from '@/lib/domain/catalog'
import { deltaKg, rangeCaption, xDomain, yAxis, type LiftPoint, type RangeKey } from '@/lib/domain/chart'

const chartConfig = { weightKg: { label: 'Weight', color: 'var(--primary)' } } satisfies ChartConfig
const DROP_COLOR = 'var(--danger)'

const YEAR_MS = 365 * 86_400_000

function tickDate(t: number, withYear = false): string {
  return new Date(t).toLocaleDateString(
    'en-US',
    withYear ? { month: 'short', year: '2-digit' } : { month: 'short', day: 'numeric' },
  )
}

/** Evenly spaced tick times across the domain; the ends are always included. */
function spreadTicks([from, to]: [number, number], count: number): number[] {
  if (count <= 1) return [from]
  return Array.from({ length: count }, (_, i) => Math.round(from + ((to - from) * i) / (count - 1)))
}

function tooltipDate(t: number): string {
  return new Date(t).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })
}

function formatDelta(kg: number): string {
  if (kg > 0) return `+${kg}kg`
  if (kg < 0) return `−${Math.abs(kg)}kg`
  return '0kg'
}

/** A chart point; `ghost` marks the copy that stretches a single session over one day. */
type ChartPoint = LiftPoint & { ghost?: boolean }

/** First tick hugs the left edge, last the right, so neither date is clipped. */
function XTick({ x, y, payload, index, count, withYear }: { x?: number | string; y?: number | string; payload?: { value: number }; index?: number; count: number; withYear?: boolean }) {
  if (typeof x !== 'number' || typeof y !== 'number' || !payload) return null
  const anchor = count === 1 ? 'middle' : index === 0 ? 'start' : index === count - 1 ? 'end' : 'middle'
  // With 7 ticks, phones keep every other one: 4 dates, still evenly spaced.
  const phoneHidden = count === 7 && index !== undefined && index % 2 === 1
  return (
    <text
      x={x}
      y={y + 2}
      dy="0.71em"
      textAnchor={anchor}
      className={`fill-muted-foreground text-[11px] ${phoneHidden ? 'max-sm:hidden' : ''}`}
    >
      {tickDate(payload.value, withYear)}
    </text>
  )
}

/** Small red downward triangle, its tip a few px above (cx, cy). */
function DropMarker({ cx, cy }: { cx?: number; cy?: number }) {
  if (cx === undefined || cy === undefined) return <g />
  const tip = cy - 4
  return (
    <g data-drop="">
      <path d={`M${cx - 4},${tip - 6} L${cx + 4},${tip - 6} L${cx},${tip} Z`} fill={DROP_COLOR} />
    </g>
  )
}

function LastDot(props: { cx?: number; cy?: number; index?: number; lastIndex: number }) {
  const { cx, cy, index, lastIndex } = props
  if (index !== lastIndex || cx === undefined || cy === undefined) return <g key={`dot-${index}`} />
  return (
    <g key="last-dot">
      <circle cx={cx} cy={cy} r={6} fill="var(--color-weightKg)" opacity={0.2} />
      <circle cx={cx} cy={cy} r={3.5} fill="var(--color-weightKg)" stroke="var(--background)" strokeWidth={1.5} />
    </g>
  )
}

function PointTooltip({ active, payload }: { active?: boolean; payload?: ReadonlyArray<{ payload?: ChartPoint }> }) {
  const p = payload?.[0]?.payload
  if (!active || !p || p.ghost) return null
  return (
    <div className="grid gap-0.5 rounded-lg bg-popover px-2.5 py-1.5 text-xs shadow-xl ring-1 ring-line-strong">
      <div className="font-medium">{tooltipDate(p.t)}</div>
      <div className="text-muted-foreground tabular-nums">
        <span className="font-medium text-foreground">{p.weightKg}kg</span> · {p.setsDone}/{p.setsTotal} sets
      </div>
    </div>
  )
}

export function LiftChartCard({
  lift,
  points,
  range,
  nextKg,
  expanded = false,
  selected = false,
  onToggle,
}: {
  lift: MainLift
  points: LiftPoint[]
  range: RangeKey
  nextKg: number
  /** Taller view with a y-axis and more dates, shown inside the chart dialog. */
  expanded?: boolean
  /** The compact card whose expanded view is open. */
  selected?: boolean
  onToggle?: () => void
}) {
  const reactId = useId()
  const titleId = `${reactId}-title`
  const gradientId = `fill-${reactId.replace(/[^a-zA-Z0-9-]/g, '')}`

  const first = points[0]
  const last = points[points.length - 1]
  const delta = deltaKg(points)
  const y = yAxis(points.map(p => p.weightKg))
  const x = xDomain(points)
  const xTicks = points.length > 1 ? (expanded ? spreadTicks(x, points.length >= 7 ? 7 : Math.min(points.length, 4)) : [first.t, last.t]) : [first.t]
  const withYear = expanded && x[1] - x[0] > YEAR_MS
  const data: ChartPoint[] =
    points.length === 1 ? [...points, { ...first, t: x[1], ghost: true }] : points
  const drops = points.flatMap((p, i) => (p.drop && i > 0 ? [{ t: p.t, above: points[i - 1].weightKg }] : []))

  return (
    <section
      aria-labelledby={titleId}
      data-expanded={expanded || undefined}
      onClick={expanded ? undefined : onToggle}
      className={`group flex min-w-0 flex-col gap-1 ${onToggle && !expanded ? 'cursor-pointer' : ''}`}
    >
      {/* No card: the text sits on the page and the graph runs the full width of its column. */}
      {expanded ? (
        // The dialog supplies the close button, so leave room for it on the right.
        <DialogTitle id={titleId} className="truncate pr-10 text-base font-medium">
          {lift.name}
        </DialogTitle>
      ) : (
        <h3
          id={titleId}
          className={`min-w-0 truncate text-[13px] font-medium ${selected ? 'text-primary' : 'text-muted-foreground'}`}
        >
          {onToggle ? (
            // Keyboard path; a mouse click anywhere on the card bubbles to the section.
            <button
              type="button"
              aria-haspopup="dialog"
              className="inline-flex max-w-full items-center gap-1.5 rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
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
      <p className="flex items-baseline gap-1 tabular-nums">
        <span className={`font-mono leading-none font-semibold tracking-tight ${expanded ? 'text-4xl' : 'text-3xl'}`}>
          {last.weightKg}
        </span>
        <span className="text-sm text-muted-foreground">kg</span>
      </p>
      <div className="mt-1 flex flex-wrap justify-between gap-x-2 font-mono text-xs text-muted-foreground tabular-nums">
        <p>
          <span className={delta < 0 ? 'text-danger' : delta > 0 ? 'text-foreground' : undefined}>
            {formatDelta(delta)}
          </span>{' '}
          <span className="font-sans">{rangeCaption(range)}</span>
        </p>
        <p>
          next <span className="font-semibold text-foreground">{nextKg}</span>kg
        </p>
      </div>
      <div role="img" aria-label={`${lift.name}: ${first.weightKg} kg to ${last.weightKg} kg`} className="mt-auto pt-3">
        <ChartContainer
          config={chartConfig}
          className={`aspect-auto w-full [&_.recharts-surface]:overflow-visible ${expanded ? 'h-64 sm:h-80' : 'h-[120px]'}`}
        >
          <AreaChart data={data} margin={{ top: 12, right: 0, bottom: 0, left: 0 }} accessibilityLayer={false}>
            <defs>
              <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--color-weightKg)" stopOpacity={0.24} />
                <stop offset="100%" stopColor="var(--color-weightKg)" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} strokeOpacity={0.35} />
            <XAxis
              dataKey="t"
              type="number"
              scale="time"
              domain={x}
              ticks={xTicks}
              interval={0}
              tickLine={false}
              axisLine={false}
              height={22}
              tick={props => <XTick {...props} count={xTicks.length} withYear={withYear} />}
            />
            {/* Compact: hidden, so it sets the scale and grid lines but takes no width and the graph reaches both edges. */}
            <YAxis
              hide={!expanded}
              type="number"
              domain={y.domain}
              ticks={y.ticks}
              interval={0}
              width={40}
              tickLine={false}
              axisLine={false}
              tickFormatter={(v: number) => `${v}`}
              tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
            />
            <ChartTooltip
              cursor={{ stroke: 'var(--muted-foreground)', strokeOpacity: 0.6, strokeDasharray: '3 3' }}
              content={<PointTooltip />}
            />
            <Area
              dataKey="weightKg"
              type="stepAfter"
              stroke="var(--color-weightKg)"
              strokeWidth={1.75}
              fill={`url(#${gradientId})`}
              isAnimationActive={false}
              dot={props => <LastDot {...props} lastIndex={points.length - 1} />}
              activeDot={{ r: 4, fill: 'var(--color-weightKg)', stroke: 'var(--background)', strokeWidth: 1.5 }}
            />
            {drops.map(d => (
              <ReferenceDot
                key={d.t}
                x={d.t}
                y={d.above}
                ifOverflow="visible"
                shape={props => DropMarker(props) as ReactElement<SVGElement>}
              />
            ))}
          </AreaChart>
        </ChartContainer>
      </div>
    </section>
  )
}
