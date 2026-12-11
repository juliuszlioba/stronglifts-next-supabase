import type { Metadata } from 'next'
import { Suspense } from 'react'
import { Skeleton } from '@/components/ui/skeleton'
import { WorkoutScreen } from '@/components/workout/workout-screen'
import { getHistory, getServerDraft } from '@/lib/data/queries'
import { computePlan } from '@/lib/domain/progression'

export const metadata: Metadata = { title: 'Workout' }

// Both reads touch cookies(), so they run inside the boundary.
async function Workout() {
  const [history, serverDraft] = await Promise.all([getHistory(), getServerDraft()])
  return <WorkoutScreen plan={computePlan(history)} serverDraft={serverDraft} />
}

function WorkoutSkeleton() {
  return (
    <div className="mx-auto flex w-full max-w-lg flex-col gap-4" aria-hidden>
      <Skeleton className="h-8 w-48" />
      <Skeleton className="h-11 w-full" />
      {Array.from({ length: 3 }, (_, i) => (
        <div key={i} className="flex flex-col gap-3 py-2">
          <Skeleton className="h-11 w-2/3" />
          <Skeleton className="h-11 w-full" />
        </div>
      ))}
    </div>
  )
}

export default function WorkoutPage() {
  return (
    <Suspense fallback={<WorkoutSkeleton />}>
      <Workout />
    </Suspense>
  )
}
