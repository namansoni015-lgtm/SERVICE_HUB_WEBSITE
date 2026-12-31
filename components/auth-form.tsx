'use client'

import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useState } from 'react'
import { useSWRConfig } from 'swr'
import { Button } from '@/components/ui/button'
import { apiSend, fieldErrors, safeNextPath } from '@/lib/api'
import { Field, FormAlert, inputClass } from './field'

export function AuthForm({ mode }: { mode: 'login' | 'register' }) {
  const router = useRouter()
  const params = useSearchParams()
  const next = safeNextPath(params.get('next'))
  const { mutate } = useSWRConfig()
  const [pending, setPending] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState<string | null>(null)

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const body =
      mode === 'register'
        ? { name: form.get('name'), email: form.get('email'), password: form.get('password') }
        : { email: form.get('email'), password: form.get('password') }

    setPending(true)
    setErrors({})
    setFormError(null)
    try {
      await apiSend(`/api/auth/${mode}`, 'POST', body)
      await mutate(() => true, undefined, { revalidate: true })
      router.push(next)
    } catch (error) {
      const fields = fieldErrors(error)
      setErrors(fields)
      if (Object.keys(fields).length === 0) {
        setFormError(error instanceof Error ? error.message : 'Something went wrong.')
      }
    } finally {
      setPending(false)
    }
  }

  const otherHref = `${mode === 'login' ? '/register' : '/login'}?next=${encodeURIComponent(next)}`

  return (
    <div className="mx-auto flex w-full max-w-sm flex-col gap-6 rounded-lg border border-border bg-card p-6 md:p-8">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">
          {mode === 'login' ? 'Sign in' : 'Create an account'}
        </h1>
        <p className="text-sm leading-relaxed text-muted-foreground">
          {mode === 'login'
            ? 'Your bookings and invoices are private to your account.'
            : 'You need an account to book, so only you can see your invoices.'}
        </p>
      </div>
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
        <FormAlert message={formError} />
        {mode === 'register' && (
          <Field id="name" label="Full name" error={errors.name}>
            <input id="name" name="name" autoComplete="name" required className={inputClass} aria-invalid={!!errors.name} />
          </Field>
        )}
        <Field id="email" label="Email" error={errors.email}>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            required
            className={inputClass}
            aria-invalid={!!errors.email}
          />
        </Field>
        <Field
          id="password"
          label="Password"
          error={errors.password}
          hint={mode === 'register' ? 'At least 8 characters.' : undefined}
        >
          <input
            id="password"
            name="password"
            type="password"
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            required
            className={inputClass}
            aria-invalid={!!errors.password}
          />
        </Field>
        <Button type="submit" disabled={pending} className="h-10">
          {pending ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Create account'}
        </Button>
      </form>
      <p className="text-sm text-muted-foreground">
        {mode === 'login' ? 'New here? ' : 'Already have an account? '}
        <Link href={otherHref} className="font-medium text-primary underline-offset-4 hover:underline">
          {mode === 'login' ? 'Create an account' : 'Sign in'}
        </Link>
      </p>
    </div>
  )
}
