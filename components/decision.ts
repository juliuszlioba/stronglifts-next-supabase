import type { Decision } from '@/lib/domain/catalog'

export const DECISION_LABEL: Record<Decision, string> = {
  increase: 'Increase',
  keep: 'Same',
  reduce: 'Decrease',
}

export const DECISION_TEXT_CLASS: Record<Decision, string> = {
  increase: 'text-primary',
  keep: 'text-amber-400',
  reduce: 'text-red-500',
}

export const DECISION_PILL_CLASS: Record<Decision, string> = {
  increase: 'bg-primary/15 text-primary ring-1 ring-primary/30',
  keep: 'bg-amber-400/15 text-amber-400 ring-1 ring-amber-400/30',
  reduce: 'bg-red-500/15 text-red-500 ring-1 ring-red-500/30',
}
