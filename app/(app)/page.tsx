import type { Metadata } from 'next'
import { Suspense } from 'react'
import { MAIN_LIFTS } from '@/lib/domain/catalog'
import { cn } from '@/lib/utils'
import { Skeleton } from '@/components/ui/skeleton'
import { ProgressView } from '@/components/progress/progress-view'
import { getProgress, getServerDraft } from '@/lib/data/queries'

export const metadata: Metadata = { title: 'Progress' }

// Both reads touch cookies(), so they run inside the boundary.
async function Progress() {
  const [progress, serverDraft] = await Promise.all([getProgress(), getServerDraft()])
  return <ProgressView progress={progress} serverDraft={serverDraft} />
}

function SessionSkeleton({ next = false }: { next?: boolean }) {
  return (
    <div className={next
      ? 'flex min-w-0 flex-col rounded-[2rem] bg-primary p-5 text-primary-foreground lg:p-6'
      : 'flex min-w-0 flex-col md:py-5 lg:py-6'
    }>
      <div className="flex h-6 items-center justify-between">
        {next ? <span className="font-semibold">Up next</span> : (
          <>
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-4 w-14" />
          </>
        )}
      </div>
      <div className="mt-1 flex h-11 items-center lg:h-12">
        <Skeleton className={next ? 'h-8 w-48 max-w-full bg-current/20 lg:h-10' : 'h-7 w-44 lg:h-8'} />
      </div>
      <div className="mt-1 flex h-6 items-center">
        <Skeleton className={next ? 'h-3.5 w-28 bg-current/15' : 'h-3.5 w-40'} />
      </div>
      <div className={next
        ? 'mt-4 divide-y divide-current/20 border-t border-current/20 lg:mt-5'
        : 'mt-4 divide-y border-t lg:mt-5'
      }>
        {['w-14', 'w-28', 'w-24'].map(width => (
          <div key={width} className="flex h-15 items-center gap-2 lg:h-16 lg:gap-4">
            <div className="mr-auto flex min-w-0 flex-col gap-1.5">
              <Skeleton className={cn('h-4 max-w-full', width, next && 'bg-current/20')} />
              {!next && <Skeleton className="h-3 w-12" />}
            </div>
            <Skeleton className={next ? 'h-4 w-20 bg-current/20' : 'h-4 w-14'} />
            {!next && <Skeleton className="h-7 w-21 rounded-full lg:w-24" />}
          </div>
        ))}
      </div>
      <Skeleton className={cn('mt-4 h-12 rounded-lg', next && 'bg-current/70')} />
    </div>
  )
}

function ProgressSkeleton() {
  return (
    <div className="flex flex-col gap-12" aria-hidden>
      <div className="mx-auto grid w-full max-w-6xl gap-8 px-4 sm:px-6 md:grid-cols-2 lg:gap-10">
        <SessionSkeleton next />
        <SessionSkeleton />
      </div>
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-5 px-4 sm:px-6">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <span className="mr-auto text-xl font-semibold tracking-tight">Lifts</span>
          <Skeleton className="h-3 w-22" />
          <Skeleton className="h-9 w-36 rounded-[10px] pointer-coarse:h-[50px]" />
        </div>
        <div className="grid grid-cols-1 gap-x-7 gap-y-10 sm:grid-cols-2">
          {MAIN_LIFTS.map(lift => (
            <div key={lift.id} className={cn('flex flex-col gap-1', lift.id === 'squat' && 'sm:col-span-full')}>
              <span className="text-sm font-medium text-muted-foreground">{lift.name}</span>
              <Skeleton className="h-7.5 w-20" />
              <Skeleton className="mt-1 h-4 w-2/3" />
              <Skeleton className="mt-3 h-36 bg-card" />
            </div>
          ))}
        </div>
      </div>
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
