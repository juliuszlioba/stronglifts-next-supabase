import { cn } from 'cn'
import { PLATE_STYLE, platesPerSide } from '@/lib/domain/plates'

// Light plates need dark numbers to stay legible.
const DARK_TEXT = new Set([15, 5])

/** One side of the bar, drawn from the centre outwards: shaft, collar, then the plates. */
export function PlateBar({ weightKg }: { weightKg: number }) {
  const plates = platesPerSide(weightKg)
  return (
    <div
      role="img"
      aria-label={`${plates.length} plates per side`}
      className="flex h-24 items-center overflow-x-auto rounded-lg bg-muted/40 px-3 ring-1 ring-foreground/5"
    >
      {/* shaft, starting at the centre of the bar */}
      <div className="h-2 w-6 shrink-0 rounded-l-full bg-zinc-500" />
      {/* collar */}
      <div className="h-6 w-2 shrink-0 rounded-sm bg-zinc-400" />
      {/* sleeve with plates */}
      <div className="relative flex h-full shrink-0 items-center gap-px">
        <div className="absolute inset-x-0 top-1/2 h-3 -translate-y-1/2 rounded-r-sm bg-zinc-600" />
        {plates.map((kg, i) => (
          <div
            key={i}
            data-plate={kg}
            style={{ height: `${PLATE_STYLE[kg].heightPct}%` }}
            className={cn(
              'relative flex w-5 shrink-0 items-center justify-center rounded-[3px] shadow-[inset_0_0_0_1px_rgb(0_0_0/0.25)]',
              PLATE_STYLE[kg].className,
              DARK_TEXT.has(kg) ? 'text-zinc-900' : 'text-white',
            )}
          >
            <span className="text-[9px] leading-none font-semibold tabular-nums [writing-mode:vertical-rl] rotate-180">
              {kg}
            </span>
          </div>
        ))}
        <div className="relative h-3 w-3 shrink-0" />
      </div>
      {plates.length === 0 && <span className="ml-3 text-xs text-muted-foreground">Empty bar</span>}
    </div>
  )
}
