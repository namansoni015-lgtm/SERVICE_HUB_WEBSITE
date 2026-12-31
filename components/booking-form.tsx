'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import useSWR from 'swr'
import { Minus, Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { apiSend, ApiClientError, fetcher, fieldErrors, type Booking, type Pricing, type Service } from '@/lib/api'
import { useSession } from '@/lib/use-session'
import { cn } from '@/lib/utils'
import { INDIAN_STATES, SUPPLIER, formatPaise } from '@/shared/gst'
import { Field, FormAlert, inputClass } from './field'

interface Slot {
  slot: string
  available: boolean
  reason: 'past' | 'booked' | null
}

function istDate(offsetDays = 0) {
  return new Date(Date.now() + 5.5 * 3600_000 + offsetDays * 86_400_000).toISOString().slice(0, 10)
}

export function BookingForm({ serviceId }: { serviceId: string }) {
  const router = useRouter()
  const { user, isLoading: sessionLoading } = useSession()
  const { data: serviceRes, error: serviceError } = useSWR<{ data: Service }>(`/api/services/${serviceId}`, fetcher)

  const [date, setDate] = useState(() => istDate(1))
  const [slot, setSlot] = useState<string | null>(null)
  const [quantity, setQuantity] = useState(1)
  const [stateCode, setStateCode] = useState<string>(SUPPLIER.stateCode)
  const [pending, setPending] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState<string | null>(null)

  const { data: availability, mutate: refreshSlots } = useSWR<{ data: { slots: Slot[] } }>(
    date ? `/api/services/${serviceId}/availability?date=${date}` : null,
    fetcher,
  )
  const { data: quote } = useSWR<{ data: Pricing }>(
    `/api/services/${serviceId}/quote?quantity=${quantity}&stateCode=${stateCode}`,
    fetcher,
    { keepPreviousData: true },
  )

  if (serviceError) {
    return (
      <p role="alert" className="text-destructive">
        {serviceError instanceof ApiClientError && serviceError.status < 500
          ? 'This service could not be found.'
          : 'Could not load this service.'}{' '}
        <Link href="/" className="underline">
          Back to services
        </Link>
      </p>
    )
  }

  const service = serviceRes?.data

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    setPending(true)
    setErrors({})
    setFormError(null)
    try {
      const res = await apiSend<{ data: Booking }>('/api/bookings', 'POST', {
        serviceId,
        date,
        slot,
        quantity,
        customer: {
          name: form.get('name'),
          phone: form.get('phone'),
          stateCode,
          address: form.get('address'),
          gstin: form.get('gstin') || undefined,
        },
        notes: form.get('notes') || undefined,
      })
      router.push(`/bookings/${res.data.id}`)
    } catch (error) {
      const fields = fieldErrors(error)
      setErrors(fields)
      if (Object.keys(fields).length === 0 || fields.slot) {
        setFormError(error instanceof Error ? error.message : 'Something went wrong.')
      }
      if (error instanceof ApiClientError && error.code === 'SLOT_TAKEN') {
        setSlot(null)
        refreshSlots()
      }
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_22rem]">
      <div className="flex flex-col gap-8">
        <header className="flex flex-col gap-3">
          <Link href="/" className="text-sm text-muted-foreground hover:text-foreground">
            {'← All services'}
          </Link>
          {service ? (
            <>
              <p className="font-mono text-xs uppercase tracking-widest text-primary">
                {service.category} · SAC {service.sacCode} · {service.durationMinutes} min
              </p>
              <h1 className="text-balance text-3xl font-semibold tracking-tight md:text-4xl">{service.name}</h1>
              <p className="max-w-prose text-pretty leading-relaxed text-muted-foreground">{service.description}</p>
            </>
          ) : (
            <div className="h-28 animate-pulse rounded-md bg-secondary" aria-hidden />
          )}
        </header>

        {!sessionLoading && !user ? (
          <div className="flex flex-col items-start gap-3 rounded-lg border border-border bg-card p-6">
            <p className="font-medium">Sign in to book this service</p>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Bookings and invoices are tied to your account so nobody else can see them.
            </p>
            <Button render={<Link href={`/login?next=/services/${serviceId}`} />} nativeButton={false}>
              Sign in or create an account
            </Button>
          </div>
        ) : (
          <form id="booking-form" onSubmit={onSubmit} noValidate className="flex flex-col gap-8">
            <FormAlert message={formError} />

            <fieldset className="flex flex-col gap-4">
              <legend className="mb-4 font-mono text-xs uppercase tracking-widest text-muted-foreground">
                1 · When
              </legend>
              <Field id="date" label="Date" error={errors.date} className="max-w-xs">
                <input
                  id="date"
                  type="date"
                  value={date}
                  min={istDate(0)}
                  max={istDate(60)}
                  onChange={(e) => {
                    setDate(e.target.value)
                    setSlot(null)
                  }}
                  className={inputClass}
                  aria-invalid={!!errors.date}
                />
              </Field>
              <div className="flex flex-col gap-2">
                <span id="slot-label" className="text-sm font-medium">
                  Start time (IST)
                </span>
                <div role="radiogroup" aria-labelledby="slot-label" className="grid grid-cols-3 gap-2 sm:grid-cols-5 md:grid-cols-9">
                  {(availability?.data.slots ?? []).map((s) => (
                    <button
                      key={s.slot}
                      type="button"
                      role="radio"
                      aria-checked={slot === s.slot}
                      disabled={!s.available}
                      title={s.reason === 'booked' ? 'Already booked' : s.reason === 'past' ? 'In the past' : undefined}
                      onClick={() => setSlot(s.slot)}
                      className={cn(
                        'rounded-md border px-2 py-2 font-mono text-sm tabular-nums transition-colors',
                        slot === s.slot
                          ? 'border-primary bg-primary text-primary-foreground'
                          : 'border-input bg-card hover:border-primary',
                        !s.available && 'cursor-not-allowed border-dashed bg-transparent text-muted-foreground line-through hover:border-input',
                      )}
                    >
                      {s.slot}
                    </button>
                  ))}
                </div>
                {errors.slot && <p className="text-sm text-destructive">{errors.slot}</p>}
              </div>
              <div className="flex flex-col gap-2">
                <span id="qty-label" className="text-sm font-medium">
                  Quantity{service ? ` (${service.unitLabel}s)` : ''}
                </span>
                <div className="flex items-center gap-2" role="group" aria-labelledby="qty-label">
                  <button
                    type="button"
                    aria-label="Decrease quantity"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    disabled={quantity <= 1}
                    className="flex size-9 items-center justify-center rounded-md border border-input bg-card disabled:opacity-40"
                  >
                    <Minus className="size-4" aria-hidden />
                  </button>
                  <output aria-live="polite" className="w-10 text-center font-mono text-lg tabular-nums">
                    {quantity}
                  </output>
                  <button
                    type="button"
                    aria-label="Increase quantity"
                    onClick={() => setQuantity((q) => Math.min(10, q + 1))}
                    disabled={quantity >= 10}
                    className="flex size-9 items-center justify-center rounded-md border border-input bg-card disabled:opacity-40"
                  >
                    <Plus className="size-4" aria-hidden />
                  </button>
                </div>
              </div>
            </fieldset>

            <fieldset className="grid gap-4 md:grid-cols-2">
              <legend className="mb-4 font-mono text-xs uppercase tracking-widest text-muted-foreground">
                2 · Bill to
              </legend>
              <Field id="name" label="Name on invoice" error={errors['customer.name']}>
                <input id="name" name="name" autoComplete="name" defaultValue={user?.name} className={inputClass} aria-invalid={!!errors['customer.name']} />
              </Field>
              <Field id="phone" label="Mobile number" error={errors['customer.phone']}>
                <input
                  id="phone"
                  name="phone"
                  inputMode="numeric"
                  autoComplete="tel-national"
                  placeholder="98765 43210"
                  className={inputClass}
                  aria-invalid={!!errors['customer.phone']}
                />
              </Field>
              <Field id="address" label="Service address" error={errors['customer.address']} className="md:col-span-2">
                <input id="address" name="address" autoComplete="street-address" className={inputClass} aria-invalid={!!errors['customer.address']} />
              </Field>
              <Field
                id="state"
                label="State (place of supply)"
                error={errors['customer.stateCode']}
                hint={stateCode === SUPPLIER.stateCode ? 'Same state as us: CGST + SGST.' : 'Different state: IGST.'}
              >
                <select id="state" value={stateCode} onChange={(e) => setStateCode(e.target.value)} className={inputClass}>
                  {INDIAN_STATES.map((s) => (
                    <option key={s.code} value={s.code}>
                      {s.code} · {s.name}
                    </option>
                  ))}
                </select>
              </Field>
              <Field id="gstin" label="GSTIN (optional)" error={errors['customer.gstin']} hint="For business input tax credit.">
                <input
                  id="gstin"
                  name="gstin"
                  maxLength={15}
                  placeholder="29ABCDE1234F1Z5"
                  className={cn(inputClass, 'font-mono uppercase')}
                  aria-invalid={!!errors['customer.gstin']}
                />
              </Field>
              <Field id="notes" label="Notes for the technician (optional)" error={errors.notes} className="md:col-span-2">
                <textarea id="notes" name="notes" rows={3} maxLength={300} className={inputClass} />
              </Field>
            </fieldset>
          </form>
        )}
      </div>

      <aside aria-label="Price summary" className="lg:sticky lg:top-6 lg:self-start">
        <div className="flex flex-col gap-4 rounded-lg border border-border bg-card p-5">
          <p className="font-mono text-xs uppercase tracking-widest text-muted-foreground">Server quote</p>
          {quote ? (
            <dl className="flex flex-col gap-2 font-mono text-sm tabular-nums">
              <div className="flex justify-between gap-4">
                <dt className="text-muted-foreground">
                  {formatPaise(quote.data.unitPrice)} × {quote.data.quantity}
                </dt>
                <dd>{formatPaise(quote.data.taxableValue)}</dd>
              </div>
              {quote.data.supplyType === 'intra-state' ? (
                <>
                  <div className="flex justify-between gap-4">
                    <dt className="text-muted-foreground">CGST {quote.data.gstRate / 2}%</dt>
                    <dd>{formatPaise(quote.data.cgst)}</dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-muted-foreground">SGST {quote.data.gstRate / 2}%</dt>
                    <dd>{formatPaise(quote.data.sgst)}</dd>
                  </div>
                </>
              ) : (
                <div className="flex justify-between gap-4">
                  <dt className="text-muted-foreground">IGST {quote.data.gstRate}%</dt>
                  <dd>{formatPaise(quote.data.igst)}</dd>
                </div>
              )}
              <div className="mt-2 flex justify-between gap-4 border-t border-foreground pt-3 text-base font-semibold">
                <dt>Total</dt>
                <dd>{formatPaise(quote.data.total)}</dd>
              </div>
            </dl>
          ) : (
            <div className="h-32 animate-pulse rounded bg-secondary" aria-hidden />
          )}
          <p className="text-xs leading-relaxed text-muted-foreground">
            Calculated by our server from the rate card. It is recalculated when you confirm.
          </p>
          {user && (
            <Button type="submit" form="booking-form" disabled={pending || !slot} className="h-11 text-base">
              {pending ? 'Booking…' : slot ? `Confirm ${slot} on ${date}` : 'Choose a time slot'}
            </Button>
          )}
        </div>
      </aside>
    </div>
  )
}
