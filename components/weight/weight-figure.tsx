import { DECISION_TEXT_CLASS } from '@/components/decision'
import type { Decision } from '@/lib/domain/catalog'
import { cn } from '@/lib/utils'

const sizes = {
  inline: '',
  row: 'text-2xl tracking-tight',
  chart: 'text-3xl leading-none tracking-tight',
  expanded: 'text-4xl leading-none tracking-tight',
  editor: 'text-[56px] leading-none tracking-tighter',
}

export function WeightFigure({
  weightKg,
  decision,
  size = 'row',
  inverse = false,
}: {
  weightKg: number
  decision?: Decision
  size?: keyof typeof sizes
  inverse?: boolean
}) {
  return (
    <span className={cn('whitespace-nowrap tabular-nums', sizes[size])}>
      <span className={cn('font-semibold transition-colors', decision && DECISION_TEXT_CLASS[decision])}>
        {weightKg}
      </span>{' '}
      <span
        className={cn(
          'font-medium tracking-normal',
          size !== 'inline' && (size === 'editor' ? 'text-lg' : 'text-sm'),
          !inverse && 'text-muted-foreground',
        )}
      >
        kg
      </span>
    </span>
  )
}
