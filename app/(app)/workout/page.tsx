import type { Metadata } from 'next'
import { Suspense } from 'react'
import { Skeleton } from '@/components/ui/skeleton'
import { WorkoutScreen } from '@/components/workout/workout-screen'
import { getHistory, getServerDraft } from '@/lib/data/queries'
import { computePlan } from '@/lib/domain/progression'
import { cn } from '@/lib/utils'

export const metadata: Metadata = { title: 'Workout' }

// Both reads touch cookies(), so they run inside the boundary.
async function Workout() {
  const [history, serverDraft] = await Promise.all([getHistory(), getServerDraft()])
  return <WorkoutScreen plan={computePlan(history)} serverDraft={serverDraft} />
}

function WorkoutSkeleton() {
  const widths = ['w-14', 'w-24', 'w-28']
  return (
    <div className="mx-auto flex w-full max-w-lg flex-col" aria-hidden>
      <div className="flex h-[30px] items-center justify-between gap-2">
        <Skeleton className="h-6 w-48" />
        <Skeleton className="h-3.5 w-16" />
      </div>
      <div className="mt-3 flex h-1 gap-[9px]">
        {widths.map(width => (
          <div key={width} className="flex flex-1 gap-1">
            {Array.from({ length: 5 }, (_, i) => (
              <div key={i} className="flex-1 rounded-full bg-surface-3" />
            ))}
          </div>
        ))}
      </div>
      <div className="mt-[18px] flex items-center justify-between gap-2">
        <div className="flex h-11 items-center gap-0.5 rounded-[10px] bg-card p-[3px] pointer-coarse:h-[50px]">
          <Skeleton className="h-full w-10 rounded-[7px]" />
          <Skeleton className="mx-3 h-3 w-3" />
          <Skeleton className="mx-3 h-3 w-12" />
        </div>
        <Skeleton className="h-11 w-26 rounded-[10px] bg-card" />
      </div>
      <div className="mt-3 divide-y border-b">
        {widths.map(width => (
          <div key={width} className="flex flex-col gap-3 py-4">
            <div className="flex items-center gap-3">
              <Skeleton className="h-11 w-24" />
              <Skeleton className={cn('h-4', width)} />
              <Skeleton className="mr-3.5 ml-auto size-4 rounded-full" />
            </div>
            <div className="flex items-center gap-2 max-[348px]:gap-1">
              {Array.from({ length: 5 }, (_, i) => (
                <Skeleton key={i} className="size-11.5 rounded-full border-2 border-surface-3 bg-transparent max-[348px]:size-11" />
              ))}
              <Skeleton className="mx-2 ml-auto h-3 w-7" />
            </div>
          </div>
        ))}
      </div>
      <Skeleton className="mt-6 h-12 rounded-lg bg-primary/20" />
      <Skeleton className="mt-6 h-3 w-28 self-center" />
    </div>
  )
}

export default function WorkoutPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6">
      <Suspense fallback={<WorkoutSkeleton />}>
        <Workout />
      </Suspense>
    </div>
  )
}
