import { Suspense } from 'react'
import { AppHeader, HeaderSkeleton } from '@/components/app-header'
import { getServerDraft } from '@/lib/data/queries'

// The draft read touches cookies(), so its promise is created inside the boundary.
function Header() {
  return <AppHeader draftPromise={getServerDraft()} />
}

export default function AppLayout({ children }: LayoutProps<'/'>) {
  return (
    <>
      <Suspense fallback={<HeaderSkeleton />}>
        <Header />
      </Suspense>
      <main className="mx-auto w-full max-w-6xl px-4 pt-4 pb-8 sm:px-6 sm:pt-6">{children}</main>
    </>
  )
}
