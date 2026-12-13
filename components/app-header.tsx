'use client'

import { use } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { LogOut } from 'lucide-react'
import { Button, buttonVariants } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { isInProgress, type Draft } from '@/lib/domain/draft'
import { createClient } from '@/lib/supabase/client'
import { cn } from '@/lib/utils'

const BAR = 'mx-auto flex h-16 w-full max-w-6xl items-center gap-1 px-4 sm:gap-1.5 sm:px-6'

/** The lime barbell mark, shared with the login page. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <span className={cn('flex size-7 items-center justify-center rounded-[8px] bg-primary text-primary-foreground', className)}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" className="size-4" aria-hidden>
        <path d="M6 7v10M18 7v10M3 10v4M21 10v4M6 12h12" />
      </svg>
    </span>
  )
}

function Logo() {
  return (
    <Link href="/" className="mr-auto flex items-center gap-2.5 text-base font-semibold tracking-tight">
      <BrandMark className="size-8 rounded-[10px] [&>svg]:size-[18px]" />
      {/* Phones show the mark alone so the bar fits 320 px; the name stays for screen readers. */}
      <span className="max-sm:sr-only">Stronglifts</span>
    </Link>
  )
}

export function AppHeader({ draftPromise }: { draftPromise: Promise<Draft | null> }) {
  const draft = use(draftPromise)
  const router = useRouter()
  const pathname = usePathname()
  const inProgress = draft !== null && isInProgress(draft)
  const onProgress = pathname === '/'

  async function signOut() {
    await createClient().auth.signOut()
    router.replace('/login')
    router.refresh()
  }

  return (
    <header className="bg-background/80 backdrop-blur">
      <div className={BAR}>
        <Logo />
        <Link
          href="/"
          aria-current={onProgress ? 'page' : undefined}
          className={cn(
            buttonVariants({ variant: 'ghost' }),
            'text-muted-foreground hover:bg-transparent aria-[current=page]:text-foreground',
            "aria-[current=page]:after:size-1 aria-[current=page]:after:rounded-full aria-[current=page]:after:bg-primary aria-[current=page]:after:content-['']",
          )}
        >
          Progress
        </Link>
        <Link href="/workout" className={cn(buttonVariants(), 'ml-1.5 px-3.5')}>
          {inProgress ? (
            <span>Continue<span className="max-[360px]:sr-only"> workout</span></span>
          ) : 'Workout'}
        </Link>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Sign out"
          title="Sign out"
          className="text-muted-foreground"
          onClick={signOut}
        >
          <LogOut aria-hidden />
        </Button>
      </div>
    </header>
  )
}

export function HeaderSkeleton() {
  return (
    <header>
      <div className={BAR} aria-hidden>
        <div className="mr-auto flex items-center gap-2.5">
          <Skeleton className="size-8 rounded-[10px]" />
          <Skeleton className="h-4 w-24" />
        </div>
        <Skeleton className="h-9 w-20" />
        <Skeleton className="h-9 w-28" />
        <Skeleton className="size-9" />
      </div>
    </header>
  )
}
