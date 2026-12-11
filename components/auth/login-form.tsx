'use client'

import { useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { Eye, EyeOff } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Spinner } from '@/components/ui/spinner'
import { createClient } from '@/lib/supabase/client'
import { cn } from '@/lib/utils'

// Matches the 44 px buttons and lift rows: taller, softer, sitting on the muted surface.
const INPUT = 'h-11 rounded-lg bg-muted px-3.5 text-[15px] md:text-[15px] dark:bg-muted'

export function LoginForm() {
  const router = useRouter()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [showPassword, setShowPassword] = useState(false)

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    setPending(true)
    setError(null)
    const { error } = await createClient().auth.signInWithPassword({
      email: String(form.get('email') ?? ''),
      password: String(form.get('password') ?? ''),
    })
    if (error) {
      setError(error.message)
      setPending(false)
      return
    }
    router.replace('/')
    router.refresh()
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-6">
      <FieldGroup className="gap-5">
        <Field>
          <FieldLabel htmlFor="email">Email</FieldLabel>
          {/* "username" is what password managers pair with the password field. */}
          <Input
            id="email"
            name="email"
            type="email"
            autoComplete="username"
            spellCheck={false}
            enterKeyHint="next"
            required
            className={INPUT}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="password">Password</FieldLabel>
          <div className="relative">
            <Input
              id="password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              enterKeyHint="go"
              required
              className={cn(INPUT, 'pr-12')}
            />
            {/* A fixed name with aria-pressed: screen readers hear "Show password, toggle button, pressed". */}
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Show password"
              aria-controls="password"
              aria-pressed={showPassword}
              title={showPassword ? 'Hide password' : 'Show password'}
              className="absolute inset-y-0 right-0 h-11 w-11 rounded-l-none rounded-r-lg text-muted-foreground hover:bg-transparent"
              onClick={() => setShowPassword(s => !s)}
            >
              {showPassword ? <EyeOff aria-hidden /> : <Eye aria-hidden />}
            </Button>
          </div>
        </Field>
      </FieldGroup>
      <Button type="submit" size="lg" className="h-11 w-full text-[15px]" disabled={pending}>
        {pending ? (
          <>
            <Spinner aria-hidden role={undefined} aria-label={undefined} />
            Signing in…
          </>
        ) : (
          'Sign in'
        )}
      </Button>
      {error && (
        <p role="alert" className="-mt-2 text-sm text-destructive">
          {error}
        </p>
      )}
    </form>
  )
}
