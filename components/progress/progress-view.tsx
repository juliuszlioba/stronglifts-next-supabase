'use client'

import { useMemo } from 'react'
import { EmptyState } from '@/components/progress/empty-state'
import { LastSessionCard } from '@/components/progress/last-session-card'
import { NextWorkoutCard } from '@/components/progress/next-workout-card'
import { isInProgress, type Draft } from '@/lib/domain/draft'
import { computePlan } from '@/lib/domain/progression'
import type { WorkoutRecord } from '@/lib/domain/types'
import { useDraftSync } from '@/lib/draft/use-draft-sync'

export function ProgressView({ history, serverDraft }: { history: WorkoutRecord[]; serverDraft: Draft | null }) {
  const plan = useMemo(() => computePlan(history), [history])
  const sync = useDraftSync({ serverDraft, plan })
  const last = history[0]
  const welcome = !last && !isInProgress(sync.draft)

  return (
    <div className="flex flex-col gap-6">
      {/*
        DOM order is the phone order: Next stacks first. With no history the welcome card
        comes above Next on a phone and takes the Last session slot on desktop.
      */}
      <div className="grid gap-4 md:grid-cols-2">
        {welcome && <EmptyState />}
        <NextWorkoutCard plan={plan} sync={sync} showStart={!welcome} />
        {last && <LastSessionCard workout={last} />}
      </div>
    </div>
  )
}
