import type { Metadata } from 'next'
import { BrandMark } from '@/components/app-header'
import { LoginForm } from '@/components/auth/login-form'
import { Card, CardContent, CardDescription, CardHeader } from '@/components/ui/card'

export const metadata: Metadata = { title: 'Sign in · Stronglifts' }

/** A solid block of brand lime with the wordmark. Stands in for the page header, so the card is the whole page. */
function BrandSlab() {
  return (
    <div className="relative bg-primary px-6 pt-[18px] pb-5 text-primary-foreground">
      <BrandMark className="size-[30px] bg-primary-foreground text-primary" />
      <span className="absolute top-[22px] right-6 text-[13px] font-semibold tabular-nums">5 × 5</span>
      <p className="mt-9 text-[40px] leading-none font-extrabold tracking-[-0.045em]">Stronglifts</p>
    </div>
  )
}

export default function LoginPage() {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 justify-center px-4 py-8 sm:px-6 sm:pt-[14vh]">
      <section aria-labelledby="sign-in-title" className="w-full max-w-sm">
        <Card className="gap-6 pt-0">
          <BrandSlab />
          <CardHeader>
            <h1 id="sign-in-title" className="text-xl font-semibold tracking-tight">
              Sign in
            </h1>
            <CardDescription>Pick up your next workout where you left off.</CardDescription>
          </CardHeader>
          <CardContent>
            <LoginForm />
          </CardContent>
        </Card>
      </section>
    </main>
  )
}
