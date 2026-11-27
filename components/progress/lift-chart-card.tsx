'use client'

import { useId, type ReactElement } from 'react'
import { Area, AreaChart, CartesianGrid, ReferenceDot, XAxis, YAxis } from 'recharts'
import { Card } from '@/components/ui/card'
import { ChartContainer, ChartTooltip, type ChartConfig } from '@/components/ui/chart'
import type { MainLift } from '@/lib/domain/catalog'
import { deltaKg, rangeCaption, xDomain, yAxis, type LiftPoint, type RangeKey } from '@/lib/domain/chart'

const chartConfig = { weightKg: { label: 'Weight', color: 'var(--primary)' } } satisfies ChartConfig
const DROP_COLOR = 'var(--color-red-500)'

function tickDate(t: number): string {
  return new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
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
function XTick({ x, y, payload, index, count }: { x?: number | string; y?: number | string; payload?: { value: number }; index?: number; count: number }) {
  if (typeof x !== 'number' || typeof y !== 'number' || !payload) return null
  const anchor = count === 1 ? 'middle' : index === 0 ? 'start' : 'end'
  return (
    <text x={x} y={y + 2} dy="0.71em" textAnchor={anchor} className="fill-muted-foreground text-[11px]">
      {tickDate(payload.value)}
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
      <circle cx={cx} cy={cy} r={3.5} fill="var(--color-weightKg)" stroke="var(--card)" strokeWidth={1.5} />
    </g>
  )
}

function PointTooltip({ active, payload }: { active?: boolean; payload?: ReadonlyArray<{ payload?: ChartPoint }> }) {
  const p = payload?.[0]?.payload
  if (!active || !p || p.ghost) return null
  return (
    <div className="grid gap-0.5 rounded-lg border border-border/50 bg-background px-2.5 py-1.5 text-xs shadow-xl">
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
}: {
  lift: MainLift
  points: LiftPoint[]
  range: RangeKey
  nextKg: number
}) {
  const reactId = useId()
  const titleId = `${reactId}-title`
  const gradientId = `fill-${reactId.replace(/[^a-zA-Z0-9-]/g, '')}`

  const first = points[0]
  const last = points[points.length - 1]
  const delta = deltaKg(points)
  const y = yAxis(points.map(p => p.weightKg))
  const x = xDomain(points)
  const xTicks = points.length > 1 ? [first.t, last.t] : [first.t]
  const data: ChartPoint[] =
    points.length === 1 ? [...points, { ...first, t: x[1], ghost: true }] : points
  const drops = points.flatMap((p, i) => (p.drop && i > 0 ? [{ t: p.t, above: points[i - 1].weightKg }] : []))

  return (
    <section aria-labelledby={titleId} className="min-w-0">
      <Card size="sm" className="h-full gap-3">
        <div className="flex flex-col gap-1 px-(--card-spacing)">
          <h3 id={titleId} className="truncate text-sm font-medium text-muted-foreground">
            {lift.name}
          </h3>
          <p className="flex items-baseline gap-1 tabular-nums">
            <span className="text-3xl leading-none font-semibold tracking-tight text-primary">{last.weightKg}</span>
            <span className="text-sm text-muted-foreground">kg</span>
          </p>
          <div className="flex flex-col text-xs text-muted-foreground tabular-nums">
            <p>
              <span className={delta < 0 ? 'text-red-400' : delta > 0 ? 'text-foreground' : undefined}>
                {formatDelta(delta)}
              </span>{' '}
              {rangeCaption(range)}
            </p>
            <p>
              next <span className="font-semibold text-foreground">{nextKg}</span>kg
            </p>
          </div>
        </div>
        <div
          role="img"
          aria-label={`${lift.name}: ${first.weightKg} kg to ${last.weightKg} kg`}
          className="mt-auto px-2"
        >
          <ChartContainer config={chartConfig} className="aspect-auto h-[130px] w-full">
            <AreaChart data={data} margin={{ top: 14, right: 10, bottom: 0, left: 0 }} accessibilityLayer={false}>
              <defs>
                <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--color-weightKg)" stopOpacity={0.4} />
                  <stop offset="100%" stopColor="var(--color-weightKg)" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} strokeOpacity={0.5} />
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
                tick={props => <XTick {...props} count={xTicks.length} />}
              />
              <YAxis
                type="number"
                domain={y.domain}
                ticks={y.ticks}
                interval={0}
                tickLine={false}
                axisLine={false}
                width={34}
                tickMargin={4}
                tick={{ fontSize: 11 }}
              />
              <ChartTooltip
                cursor={{ stroke: 'var(--muted-foreground)', strokeOpacity: 0.6, strokeDasharray: '3 3' }}
                content={<PointTooltip />}
              />
              <Area
                dataKey="weightKg"
                type="stepAfter"
                stroke="var(--color-weightKg)"
                strokeWidth={2}
                fill={`url(#${gradientId})`}
                isAnimationActive={false}
                dot={props => <LastDot {...props} lastIndex={points.length - 1} />}
                activeDot={{ r: 4, fill: 'var(--color-weightKg)', stroke: 'var(--card)', strokeWidth: 1.5 }}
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
      </Card>
    </section>
  )
}
