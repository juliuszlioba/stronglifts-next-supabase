'use client'

import { Toggle } from '@/components/ui/toggle'
import { SET_TOGGLE_CLASS, TechniqueLink } from '@/components/workout/main-lift-row'
import type { Assistance } from '@/lib/domain/catalog'

export function AssistanceRow({
  exercise,
  done,
  onToggle,
}: {
  exercise: Assistance
  done: boolean[]
  onToggle: (index: number) => void
}) {
  return (
    <li className="flex flex-col gap-3 py-4">
      <div className="flex min-h-11 items-center gap-3">
        <p className="min-w-0 flex-1 truncate text-base font-medium">{exercise.name}</p>
        <TechniqueLink name={exercise.name} url={exercise.url} />
      </div>
      <div className="flex items-center gap-2">
        {done.map((d, i) => (
          <Toggle
            key={i}
            aria-label={`${exercise.name} set ${i + 1}`}
            pressed={d}
            onPressedChange={() => onToggle(i)}
            className={SET_TOGGLE_CLASS}
          >
            {exercise.reps}
          </Toggle>
        ))}
      </div>
    </li>
  )
}
