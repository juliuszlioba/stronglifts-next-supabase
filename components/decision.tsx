import { ArrowDownRight, ArrowUpRight, Minus, type LucideIcon } from 'lucide-react'
import type { Decision } from '@/lib/domain/catalog'

export const DECISION_LABEL: Record<Decision, string> = {
  increase: 'Increase',
  keep: 'Same',
  reduce: 'Decrease',
}

export const DECISION_TEXT_CLASS: Record<Decision, string> = {
  increase: 'text-primary',
  keep: 'text-warning',
  reduce: 'text-danger',
}

const icons: Record<Decision, LucideIcon> = {
  increase: ArrowUpRight,
  keep: Minus,
  reduce: ArrowDownRight,
}

export function DecisionIcon({ decision, className }: { decision: Decision; className: string }) {
  const Icon = icons[decision]
  return <Icon aria-hidden strokeWidth={2.5} className={className} />
}
