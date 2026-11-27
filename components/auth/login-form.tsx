'use client'

import { useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Spinner } from '@/components/ui/spinner'
import { createClient } from '@/lib/supabase/client'

// Matches the 44 px buttons and lift rows: taller, softer, sitting on the muted surface.
const INPUT = 'h-11 rounded-lg bg-muted px-3.5 text-[15px] md:text-[15px] dark:bg-muted'

export function LoginForm() {
  const router = useRouter()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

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
          <Input id="email" name="email" type="email" autoComplete="email" required className={INPUT} />
        </Field>
        <Field>
          <FieldLabel htmlFor="password">Password</FieldLabel>
          <Input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            className={INPUT}
          />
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
