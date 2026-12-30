'use client'

import { useMemo } from 'react'
import { EmptyState } from '@/components/progress/empty-state'
import { LiftCharts } from '@/components/progress/lift-charts'
import { LastSessionCard } from '@/components/progress/last-session-card'
import { WorkoutWeeks } from '@/components/progress/workout-calendar'
import { NextWorkoutCard } from '@/components/progress/next-workout-card'
import type { ProgressData } from '@/lib/data/queries'
import { MAIN_LIFTS, type MainLiftId } from '@/lib/domain/catalog'
import { isInProgress, type Draft } from '@/lib/domain/draft'
import { computePlan } from '@/lib/domain/progression'
import type { WorkoutRecord } from '@/lib/domain/types'
import { useDraftSync } from '@/lib/draft/use-draft-sync'

export function ProgressView({ progress, serverDraft }: { progress: ProgressData; serverDraft: Draft | null }) {
  const { lifts, plan: planHistory } = progress
  const plan = useMemo(() => computePlan(planHistory), [planHistory])
  const sync = useDraftSync({ serverDraft, plan })
  const last = planHistory[0]
  const welcome = !last && !isInProgress(sync.draft)
  // Same source as the Next card, so "next {w}kg" always matches it.
  // Editing or deleting the last workout changes the plan: a pending draft follows it, except for
  // weights the user set by hand. Without a draft the Next card is the plan itself.
  function onLastChanged(next: WorkoutRecord | null) {
    if (!sync.persisted || !last) return
    // planHistory starts with the last workout and holds every older workout the plan can fall back on.
    const nextHistory = next ? [next, ...planHistory.slice(1)] : planHistory.slice(1)
    sync.dispatch({ kind: 'rebase', from: plan, to: computePlan(nextHistory) })
  }
  const nextWeights = Object.fromEntries(
    MAIN_LIFTS.map(l => [l.id, sync.draft.lifts[l.id].weightKg]),
  ) as Record<MainLiftId, number>

  return (
    <div className="flex flex-col gap-12">
      {/*
        DOM order is the phone order: Next stacks first. With no history the welcome card
        comes above Next on a phone and takes the Last workout slot on desktop.
      */}
      <div className="mx-auto grid w-full max-w-6xl gap-8 px-4 sm:px-6 md:grid-cols-2 lg:gap-10">
        {welcome && <EmptyState />}
        <NextWorkoutCard plan={plan} sync={sync} showStart={!welcome} />
        {last && <LastSessionCard workout={last} onChanged={onLastChanged} />}
      </div>
      {last && <WorkoutWeeks key={last.id} workouts={progress.recentWeeks} />}
      {last && <LiftCharts lifts={lifts} latestDay={last.day} nextWeights={nextWeights} />}
    </div>
  )
}
