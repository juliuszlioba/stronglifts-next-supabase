import { BAR_WEIGHT_KG } from '@/lib/domain/catalog'

/** Plates available per side, heaviest first. */
export const PLATES_KG = [25, 20, 15, 10, 5, 2.5, 1.25] as const

/** The heaviest plate the lifter can load: some gyms stop at 20 kg. */
export const MAX_PLATE_OPTIONS = [20, 25] as const
export type MaxPlateKg = (typeof MAX_PLATE_OPTIONS)[number]
export const DEFAULT_MAX_PLATE_KG: MaxPlateKg = 25

/** Greedy plate breakdown for one side of the bar. Leftovers that no plate can make are dropped. */
export function platesPerSide(totalKg: number, maxPlateKg: MaxPlateKg = DEFAULT_MAX_PLATE_KG): number[] {
  if (!(totalKg > BAR_WEIGHT_KG)) return []
  let remaining = (totalKg - BAR_WEIGHT_KG) / 2
  const plates: number[] = []
  for (const plate of PLATES_KG) {
    if (plate > maxPlateKg) continue
    // Small epsilon guards against float drift on values like 0.1 + 0.2.
    while (remaining + 1e-9 >= plate) {
      plates.push(plate)
      remaining -= plate
    }
  }
  return plates
}

/** Colour and relative height (percent of the tallest plate) for each plate size. */
export const PLATE_STYLE: Record<number, { className: string; heightPct: number }> = {
  25: { className: 'bg-red-600', heightPct: 100 },
  20: { className: 'bg-blue-500', heightPct: 92 },
  15: { className: 'bg-yellow-400', heightPct: 82 },
  10: { className: 'bg-green-500', heightPct: 72 },
  5: { className: 'bg-orange-500', heightPct: 60 },
  2.5: { className: 'bg-red-500', heightPct: 50 },
  // Change plates are chrome on a real bar.
  1.25: { className: 'bg-zinc-300', heightPct: 40 },
}
