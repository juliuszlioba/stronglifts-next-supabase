import { BAR_WEIGHT_KG } from '@/lib/domain/catalog'

/** Plates available per side, heaviest first. */
export const PLATES_KG = [20, 15, 10, 5, 2.5, 1.25] as const

/** Greedy plate breakdown for one side of the bar. Leftovers that no plate can make are dropped. */
export function platesPerSide(totalKg: number): number[] {
  if (!(totalKg > BAR_WEIGHT_KG)) return []
  let remaining = (totalKg - BAR_WEIGHT_KG) / 2
  const plates: number[] = []
  for (const plate of PLATES_KG) {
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
  20: { className: 'bg-blue-500', heightPct: 100 },
  15: { className: 'bg-yellow-400', heightPct: 88 },
  10: { className: 'bg-green-500', heightPct: 76 },
  5: { className: 'bg-orange-500', heightPct: 62 },
  2.5: { className: 'bg-red-500', heightPct: 50 },
  // Change plates are chrome on a real bar.
  1.25: { className: 'bg-zinc-300', heightPct: 40 },
}
