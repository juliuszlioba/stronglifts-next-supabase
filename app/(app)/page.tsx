import type { Metadata } from 'next'
import { Suspense } from 'react'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { ProgressView } from '@/components/progress/progress-view'
import { getProgress, getServerDraft } from '@/lib/data/queries'

export const metadata: Metadata = { title: 'Progress' }

// Both reads touch cookies(), so they run inside the boundary.
async function Progress() {
  const [progress, serverDraft] = await Promise.all([getProgress(), getServerDraft()])
  return <ProgressView progress={progress} serverDraft={serverDraft} />
}

function CardSkeleton({ rows }: { rows: number }) {
  return (
    <Card className="h-full">
      <CardHeader>
        <Skeleton className="h-7 w-48" />
      </CardHeader>
      <CardContent>
        {Array.from({ length: rows }, (_, i) => (
          <Skeleton key={i} className="h-9 w-full" />
        ))}
      </CardContent>
    </Card>
  )
}

function ProgressSkeleton() {
  return (
    <div className="grid gap-4 md:grid-cols-2" aria-hidden>
      <CardSkeleton rows={3} />
      <CardSkeleton rows={3} />
    </div>
  )
}

export default function ProgressPage() {
  return (
    <>
      <h1 className="sr-only">Progress</h1>
      <Suspense fallback={<ProgressSkeleton />}>
        <Progress />
      </Suspense>
    </>
  )
}
