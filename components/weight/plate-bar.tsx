import { cn } from 'cn'
import { PLATE_STYLE } from '@/lib/domain/plates'

// Light plates need dark numbers to stay legible.
const DARK_TEXT = new Set([15, 5, 1.25])

/** One side of the bar, drawn from the centre outwards: shaft, collar, then the plates. */
export function PlateBar({ plates }: { plates: number[] }) {
  return (
    <div
      role="img"
      aria-label={`${plates.length} plates per side`}
      className="flex h-28 items-center justify-center overflow-x-auto px-3"
    >
      {/* shaft, starting at the centre of the bar */}
      <div className="h-2 w-9 shrink-0 rounded-l-full bg-zinc-500" />
      {/* collar */}
      <div className="h-6.5 w-2 shrink-0 rounded-sm bg-zinc-400" />
      {/* sleeve with plates */}
      <div className="relative flex h-full shrink-0 items-center gap-0.5 pr-5.5">
        <div className="absolute inset-x-0 top-1/2 h-3 -translate-y-1/2 rounded-r-sm bg-zinc-600" />
        {plates.map((kg, i) => (
          <div
            key={i}
            data-plate={kg}
            style={{ height: `${PLATE_STYLE[kg].heightPct}%` }}
            className={cn(
              'relative flex w-8 shrink-0 items-center justify-center rounded-[4px]',
              'shadow-[inset_0_0_0_1px_rgb(0_0_0/0.25),inset_0_-10px_14px_-10px_rgb(0_0_0/0.35)]',
              // A wider gap marks where one plate size ends and the next begins.
              i > 0 && plates[i - 1] !== kg && 'ml-1.5',
              PLATE_STYLE[kg].className,
              DARK_TEXT.has(kg) ? 'text-zinc-900' : 'text-white',
            )}
          >
            <span
              className={cn(
                'leading-none font-bold tracking-tight tabular-nums',
                kg === 1.25 ? 'text-[11.5px] tracking-tighter' : 'text-[15px]',
              )}
            >
              {kg}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}
