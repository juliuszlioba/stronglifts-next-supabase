'use client'

import { use } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Dumbbell, LogOut } from 'lucide-react'
import { Button, buttonVariants } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { isInProgress, type Draft } from '@/lib/domain/draft'
import { createClient } from '@/lib/supabase/client'

const BAR = 'mx-auto flex h-14 w-full max-w-6xl items-center gap-2 px-4'

function Logo() {
  return (
    <Link href="/" className="mr-auto flex items-center gap-2 font-semibold tracking-tight">
      <Dumbbell className="size-5 text-primary" aria-hidden />
      Stronglifts
    </Link>
  )
}

export function AppHeader({ draftPromise }: { draftPromise: Promise<Draft | null> }) {
  const draft = use(draftPromise)
  const router = useRouter()
  const inProgress = draft !== null && isInProgress(draft)

  async function signOut() {
    await createClient().auth.signOut()
    router.replace('/login')
    router.refresh()
  }

  return (
    <header className="border-b bg-background/80 backdrop-blur">
      <div className={BAR}>
        <Logo />
        <Link href="/" className={buttonVariants({ variant: 'ghost' })}>
          Progress
        </Link>
        <Link href="/workout" className={buttonVariants()}>
          {inProgress ? 'Continue' : 'Start workout'}
        </Link>
        <Button variant="ghost" size="icon" aria-label="Sign out" title="Sign out" onClick={signOut}>
          <LogOut aria-hidden />
        </Button>
      </div>
    </header>
  )
}

export function HeaderSkeleton() {
  return (
    <header className="border-b">
      <div className={BAR} aria-hidden>
        <div className="mr-auto flex items-center gap-2">
          <Skeleton className="size-5 rounded-full" />
          <Skeleton className="h-4 w-24" />
        </div>
        <Skeleton className="h-9 w-20" />
        <Skeleton className="h-9 w-28" />
        <Skeleton className="size-9" />
      </div>
    </header>
  )
}
