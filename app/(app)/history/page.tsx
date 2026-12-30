import type { Metadata } from 'next'
import { Suspense } from 'react'
import { HistoryTable } from '@/components/progress/history-table'
import { Skeleton } from '@/components/ui/skeleton'
import { getInitialHistory } from '@/lib/data/queries'

export const metadata: Metadata = { title: 'History' }

async function History() {
  const { recent, total } = await getInitialHistory()
  return <HistoryTable recent={recent} total={total} />
}

export default function HistoryPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6">
      <Suspense fallback={<Skeleton className="h-64 w-full" aria-label="Loading history" />}>
        <History />
      </Suspense>
    </div>
  )
}
