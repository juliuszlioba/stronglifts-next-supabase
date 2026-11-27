import type { Metadata } from 'next'
import { BrandMark } from '@/components/app-header'
import { LoginForm } from '@/components/auth/login-form'
import { Card, CardContent, CardDescription, CardHeader } from '@/components/ui/card'

export const metadata: Metadata = { title: 'Sign in · Stronglifts' }

/** Echoes the lift charts: a stepped line climbing session by session, ending on the ringed dot. */
function ProgressLine() {
  // Rising steps with one deload, like a real training block. Ends at x=360 so the dot lines up with the card padding.
  const line = 'M0 80 H40 V72 H80 V64 H120 V56 H160 V48 H200 V62 H240 V46 H280 V38 H320 V30 H360'
  return (
    <svg viewBox="0 0 384 96" preserveAspectRatio="xMinYMax meet" className="block h-24 w-full" aria-hidden>
      <defs>
        <linearGradient id="login-progress-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--primary)" stopOpacity={0.24} />
          <stop offset="100%" stopColor="var(--primary)" stopOpacity={0} />
        </linearGradient>
      </defs>
      <path d={`${line} V96 H0 Z`} fill="url(#login-progress-fill)" />
      <path d={line} fill="none" stroke="var(--primary)" strokeWidth={1.75} strokeLinejoin="round" />
      <circle cx={360} cy={30} r={6} fill="var(--primary)" opacity={0.2} />
      <circle cx={360} cy={30} r={3.5} fill="var(--primary)" stroke="var(--card)" strokeWidth={1.5} />
    </svg>
  )
}

export default function LoginPage() {
  return (
    <>
      <header className="border-b">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center px-4 sm:px-6">
          <span className="flex items-center gap-2.5 text-[15px] font-semibold tracking-tight">
            <BrandMark />
            Stronglifts
          </span>
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-6xl flex-1 justify-center px-4 py-8 sm:px-6 sm:pt-[12vh]">
        <section aria-labelledby="sign-in-title" className="w-full max-w-sm">
          <Card className="gap-6 pt-0">
            <ProgressLine />
            <CardHeader className="-mt-2">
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
    </>
  )
}
