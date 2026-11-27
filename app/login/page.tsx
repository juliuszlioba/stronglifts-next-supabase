import type { Metadata } from 'next'
import { Dumbbell } from 'lucide-react'
import { LoginForm } from '@/components/auth/login-form'

export const metadata: Metadata = { title: 'Login · Stronglifts' }

export default function LoginPage() {
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-12">
      <div className="flex w-full max-w-sm flex-col gap-6">
        <div className="flex flex-col items-center gap-3 text-center">
          <span className="flex size-11 items-center justify-center rounded-xl bg-primary/15 text-primary">
            <Dumbbell className="size-6" aria-hidden />
          </span>
          <p className="text-sm font-medium text-muted-foreground">Stronglifts</p>
          <h1 className="text-2xl font-semibold tracking-tight">Login</h1>
        </div>
        <LoginForm />
      </div>
    </main>
  )
}
