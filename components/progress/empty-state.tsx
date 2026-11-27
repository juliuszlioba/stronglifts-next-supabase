import Link from 'next/link'
import { Dumbbell } from 'lucide-react'
import { buttonVariants } from '@/components/ui/button'
import { Card, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { cn } from '@/lib/utils'

export function EmptyState() {
  return (
    <section aria-labelledby="welcome-title" className="md:order-last">
      <Card className="h-full bg-linear-to-br from-primary/10 via-card to-card">
        <CardHeader>
          <div className="mb-2 flex size-10 items-center justify-center rounded-full bg-primary/15 ring-1 ring-primary/30">
            <Dumbbell className="size-5 text-primary" aria-hidden />
          </div>
          <CardTitle id="welcome-title" className="text-lg font-semibold">
            Welcome to Stronglifts
          </CardTitle>
          <CardDescription className="max-w-prose text-pretty">
            Every lift starts on the empty 20 kg bar. Finish all your sets and the next session adds weight; miss
            some and it stays the same.
          </CardDescription>
        </CardHeader>
        <CardFooter className="mt-auto">
          <Link href="/workout" className={cn(buttonVariants({ size: 'lg' }), 'w-full px-4 sm:w-auto')}>
            Start Workout A
          </Link>
        </CardFooter>
      </Card>
    </section>
  )
}
