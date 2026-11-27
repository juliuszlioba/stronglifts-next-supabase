'use client'

import { useMemo } from 'react'
import { EmptyState } from '@/components/progress/empty-state'
import { HistoryTable } from '@/components/progress/history-table'
import { LiftCharts } from '@/components/progress/lift-charts'
import { LastSessionCard } from '@/components/progress/last-session-card'
import { NextWorkoutCard } from '@/components/progress/next-workout-card'
import { MAIN_LIFTS, type MainLiftId } from '@/lib/domain/catalog'
import { isInProgress, type Draft } from '@/lib/domain/draft'
import { computePlan } from '@/lib/domain/progression'
import type { WorkoutRecord } from '@/lib/domain/types'
import { useDraftSync } from '@/lib/draft/use-draft-sync'

export function ProgressView({ history, serverDraft }: { history: WorkoutRecord[]; serverDraft: Draft | null }) {
  const plan = useMemo(() => computePlan(history), [history])
  const sync = useDraftSync({ serverDraft, plan })
  const last = history[0]
  const welcome = !last && !isInProgress(sync.draft)
  // Same source as the Next card, so "next {w}kg" always matches it.
  // Editing or deleting the last session changes the plan: a pending draft follows it, except for
  // weights the user set by hand. Without a draft the Next card is the plan itself.
  function onLastChanged(next: WorkoutRecord | null) {
    if (!sync.persisted || !last) return
    const nextHistory = next ? [next, ...history.slice(1)] : history.slice(1)
    sync.dispatch({ kind: 'rebase', from: plan, to: computePlan(nextHistory) })
  }
  const nextWeights = Object.fromEntries(
    MAIN_LIFTS.map(l => [l.id, sync.draft.lifts[l.id].weightKg]),
  ) as Record<MainLiftId, number>

  return (
    <div className="flex flex-col gap-12">
      {/*
        DOM order is the phone order: Next stacks first. With no history the welcome card
        comes above Next on a phone and takes the Last session slot on desktop.
      */}
      <div className="grid items-start gap-10 md:grid-cols-2 md:gap-12">
        {welcome && <EmptyState />}
        <NextWorkoutCard plan={plan} sync={sync} showStart={!welcome} />
        {last && <LastSessionCard workout={last} onChanged={onLastChanged} />}
      </div>
      {last && <LiftCharts history={history} nextWeights={nextWeights} />}
      {last && <HistoryTable history={history} />}
    </div>
  )
}
