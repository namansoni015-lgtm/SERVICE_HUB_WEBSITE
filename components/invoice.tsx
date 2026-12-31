'use client'

import Link from 'next/link'
import { useState } from 'react'
import useSWR from 'swr'
import { Printer } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { apiSend, ApiClientError, fetcher, type Booking } from '@/lib/api'
import { paiseToWords } from '@/shared/amount-in-words'
import { formatPaise, stateName } from '@/shared/gst'
import { cn } from '@/lib/utils'
import { FormAlert } from './field'

const money = (paise: number) => formatPaise(paise).replace('₹', '')

export function Invoice({ bookingId }: { bookingId: string }) {
  const { data, error, mutate } = useSWR<{ data: Booking }>(`/api/bookings/${bookingId}`, fetcher)
  const [cancelError, setCancelError] = useState<string | null>(null)
  const [cancelling, setCancelling] = useState(false)

  if (error) {
    const status = error instanceof ApiClientError ? error.status : 500
    return (
      <div className="flex flex-col items-start gap-3 rounded-lg border border-border bg-card p-6">
        <p className="font-medium">
          {status === 401 ? 'Sign in to view this invoice.' : status === 404 || status === 400 ? 'Invoice not found.' : 'Could not load this invoice.'}
        </p>
        <Button
          render={<Link href={status === 401 ? `/login?next=/bookings/${bookingId}` : '/bookings'} />}
          nativeButton={false}
        >
          {status === 401 ? 'Sign in' : 'Back to my bookings'}
        </Button>
      </div>
    )
  }
  if (!data) return <div className="mx-auto h-[40rem] max-w-3xl animate-pulse rounded-lg bg-card" aria-hidden />

  const b = data.data
  const p = b.pricing
  const intra = p.supplyType === 'intra-state'
  const upcoming = b.status === 'confirmed'

  async function cancel() {
    if (!window.confirm('Cancel this booking? The slot will be released.')) return
    setCancelling(true)
    setCancelError(null)
    try {
      const res = await apiSend<{ data: Booking }>(`/api/bookings/${b.id}/cancel`, 'POST')
      await mutate(res, { revalidate: false })
    } catch (e) {
      setCancelError(e instanceof Error ? e.message : 'Could not cancel.')
    } finally {
      setCancelling(false)
    }
  }

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link href="/bookings" className="text-sm text-muted-foreground hover:text-foreground">
          {'← My bookings'}
        </Link>
        <div className="flex gap-2">
          {upcoming && (
            <Button variant="outline" onClick={cancel} disabled={cancelling}>
              {cancelling ? 'Cancelling…' : 'Cancel booking'}
            </Button>
          )}
          <Button onClick={() => window.print()}>
            <Printer aria-hidden />
            Print invoice
          </Button>
        </div>
      </div>
      <FormAlert message={cancelError} />

      <article
        aria-label={`Tax invoice ${b.invoiceNumber}`}
        className="relative flex flex-col gap-8 overflow-hidden rounded-lg border border-border bg-card p-6 text-sm md:p-10 print:rounded-none print:border-0 print:p-0"
      >
        <div
          aria-hidden
          className={cn(
            'pointer-events-none absolute right-6 top-24 -rotate-12 rounded-md border-4 px-4 py-1 font-mono text-2xl font-semibold uppercase tracking-widest opacity-80 md:right-10 md:top-10',
            b.status === 'confirmed' ? 'border-primary text-primary' : 'border-destructive text-destructive',
          )}
        >
          {b.status}
        </div>

        <header className="flex flex-col gap-6 border-b-2 border-foreground pb-6 md:flex-row md:justify-between">
          <div className="flex flex-col gap-1">
            <p className="font-mono text-xs font-semibold uppercase tracking-widest text-primary">Tax invoice</p>
            <h1 className="text-xl font-semibold">{b.supplier.legalName}</h1>
            <p className="max-w-xs leading-relaxed text-muted-foreground">{b.supplier.address}</p>
            <p className="font-mono">GSTIN {b.supplier.gstin}</p>
          </div>
          <dl className="grid grid-cols-[auto_auto] content-start gap-x-6 gap-y-1 font-mono md:pr-0 md:pt-16">
            <dt className="text-muted-foreground">Invoice no.</dt>
            <dd className="font-semibold">{b.invoiceNumber}</dd>
            <dt className="text-muted-foreground">Invoice date</dt>
            <dd>{b.createdAt.slice(0, 10)}</dd>
            <dt className="text-muted-foreground">Place of supply</dt>
            <dd>
              {b.customer.stateCode} · {stateName(b.customer.stateCode)}
            </dd>
            <dt className="text-muted-foreground">Reverse charge</dt>
            <dd>No</dd>
          </dl>
        </header>

        <section className="grid gap-6 md:grid-cols-2">
          <div className="flex flex-col gap-1">
            <h2 className="font-mono text-xs uppercase tracking-widest text-muted-foreground">Billed to</h2>
            <p className="font-semibold">{b.customer.name}</p>
            <p className="leading-relaxed">{b.customer.address}</p>
            <p>
              {stateName(b.customer.stateCode)} ({b.customer.stateCode})
            </p>
            <p className="font-mono">{b.customer.gstin ? `GSTIN ${b.customer.gstin}` : 'Unregistered (B2C)'}</p>
            <p className="text-muted-foreground">
              {b.customer.phone} · {b.customer.email}
            </p>
          </div>
          <div className="flex flex-col gap-1">
            <h2 className="font-mono text-xs uppercase tracking-widest text-muted-foreground">Appointment</h2>
            <p className="font-mono text-base font-semibold">
              {b.date} at {b.slot} IST
            </p>
            <p>{b.service.durationMinutes} minutes per {b.service.unitLabel}</p>
            {b.notes && <p className="leading-relaxed text-muted-foreground">Note: {b.notes}</p>}
          </div>
        </section>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[34rem] border-collapse font-mono tabular-nums">
            <caption className="sr-only">Line items</caption>
            <thead>
              <tr className="border-y border-foreground text-left text-xs uppercase tracking-wider">
                <th scope="col" className="py-2 pr-3 font-medium">Description</th>
                <th scope="col" className="px-3 py-2 font-medium">SAC</th>
                <th scope="col" className="px-3 py-2 text-right font-medium">Qty</th>
                <th scope="col" className="px-3 py-2 text-right font-medium">Rate (₹)</th>
                <th scope="col" className="py-2 pl-3 text-right font-medium">Taxable (₹)</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-b border-border">
                <td className="py-3 pr-3 font-sans">{b.service.name}</td>
                <td className="px-3 py-3">{b.service.sacCode}</td>
                <td className="px-3 py-3 text-right">{p.quantity}</td>
                <td className="px-3 py-3 text-right">{money(p.unitPrice)}</td>
                <td className="py-3 pl-3 text-right">{money(p.taxableValue)}</td>
              </tr>
            </tbody>
            <tfoot>
              <tr>
                <th scope="row" colSpan={4} className="pt-3 pr-3 text-right font-normal text-muted-foreground">
                  Taxable value
                </th>
                <td className="pt-3 pl-3 text-right">{money(p.taxableValue)}</td>
              </tr>
              {intra ? (
                <>
                  <tr>
                    <th scope="row" colSpan={4} className="pt-1 pr-3 text-right font-normal text-muted-foreground">
                      CGST @ {p.gstRate / 2}%
                    </th>
                    <td className="pt-1 pl-3 text-right">{money(p.cgst)}</td>
                  </tr>
                  <tr>
                    <th scope="row" colSpan={4} className="pt-1 pr-3 text-right font-normal text-muted-foreground">
                      SGST @ {p.gstRate / 2}%
                    </th>
                    <td className="pt-1 pl-3 text-right">{money(p.sgst)}</td>
                  </tr>
                </>
              ) : (
                <tr>
                  <th scope="row" colSpan={4} className="pt-1 pr-3 text-right font-normal text-muted-foreground">
                    IGST @ {p.gstRate}%
                  </th>
                  <td className="pt-1 pl-3 text-right">{money(p.igst)}</td>
                </tr>
              )}
              <tr className="text-base font-semibold">
                <th scope="row" colSpan={4} className="pt-3 pr-3 text-right">
                  <span className="border-t-2 border-foreground pt-2">Invoice total</span>
                </th>
                <td className="pt-3 pl-3 text-right">
                  <span className="border-t-2 border-foreground pt-2">{formatPaise(p.total)}</span>
                </td>
              </tr>
            </tfoot>
          </table>
        </div>

        <p className="rounded-md bg-secondary px-4 py-3 leading-relaxed print:bg-transparent print:px-0">
          <span className="text-muted-foreground">Amount in words: </span>
          <span className="font-medium">{paiseToWords(p.total)}</span>
        </p>

        <footer className="flex flex-col gap-1 border-t border-border pt-4 text-xs leading-relaxed text-muted-foreground">
          <p>
            {intra
              ? `Intra-state supply (Karnataka to Karnataka): GST ${p.gstRate}% split equally into CGST and SGST.`
              : `Inter-state supply (Karnataka to ${stateName(b.customer.stateCode)}): IGST ${p.gstRate}%.`}{' '}
            Amounts are computed by the server from the published rate card.
          </p>
          {b.status === 'cancelled' && b.cancelledAt && (
            <p className="text-destructive">Cancelled on {b.cancelledAt.slice(0, 10)}. A credit note will be issued for any amount paid.</p>
          )}
          <p>This is a computer-generated invoice. Queries: {b.supplier.email}</p>
        </footer>
      </article>
    </div>
  )
}
