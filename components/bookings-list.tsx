'use client'

import Link from 'next/link'
import { useState } from 'react'
import useSWR from 'swr'
import { Button } from '@/components/ui/button'
import { ApiClientError, fetcher, type Booking, type Pagination } from '@/lib/api'
import { formatPaise } from '@/shared/gst'
import { Pager } from './pager'
import { StatusBadge } from './status-badge'

export function BookingsList() {
  const [page, setPage] = useState(1)
  const { data, error, isLoading } = useSWR<{ data: Booking[]; pagination: Pagination }>(
    `/api/bookings?page=${page}&limit=8`,
    fetcher,
    { keepPreviousData: true },
  )

  if (error instanceof ApiClientError && error.status === 401) {
    return (
      <div className="flex flex-col items-start gap-3 rounded-lg border border-border bg-card p-6">
        <p className="font-medium">Sign in to see your bookings</p>
        <Button render={<Link href="/login?next=/bookings" />} nativeButton={false}>
          Sign in
        </Button>
      </div>
    )
  }
  if (error) {
    return (
      <p role="alert" className="text-destructive">
        Could not load bookings: {error.message}
      </p>
    )
  }
  if (isLoading || !data) {
    return <div className="h-64 animate-pulse rounded-lg bg-card" aria-hidden />
  }
  if (data.data.length === 0) {
    return (
      <div className="flex flex-col items-start gap-3 rounded-lg border border-dashed border-input p-8">
        <p className="font-medium">No bookings yet</p>
        <p className="text-sm text-muted-foreground">Pick a service from the rate card to make your first booking.</p>
        <Button render={<Link href="/" />} nativeButton={false}>
          Browse services
        </Button>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="overflow-x-auto rounded-lg border border-border bg-card">
        <table className="w-full min-w-[40rem] text-left text-sm">
          <caption className="sr-only">Your bookings</caption>
          <thead className="border-b border-border font-mono text-xs uppercase tracking-wider text-muted-foreground">
            <tr>
              <th scope="col" className="px-4 py-3 font-medium">Invoice</th>
              <th scope="col" className="px-4 py-3 font-medium">Service</th>
              <th scope="col" className="px-4 py-3 font-medium">Scheduled</th>
              <th scope="col" className="px-4 py-3 font-medium">Status</th>
              <th scope="col" className="px-4 py-3 text-right font-medium">Total</th>
            </tr>
          </thead>
          <tbody>
            {data.data.map((b) => (
              <tr key={b.id} className="border-b border-border last:border-0 hover:bg-secondary/50">
                <td className="px-4 py-3 font-mono">
                  <Link href={`/bookings/${b.id}`} className="font-medium text-primary underline-offset-4 hover:underline">
                    {b.invoiceNumber ?? 'Pending'}
                  </Link>
                </td>
                <td className="px-4 py-3">
                  {b.service.name}
                  <span className="text-muted-foreground"> × {b.pricing.quantity}</span>
                </td>
                <td className="px-4 py-3 font-mono tabular-nums">
                  {b.date} {b.slot}
                </td>
                <td className="px-4 py-3">
                  <StatusBadge status={b.status} />
                </td>
                <td className="px-4 py-3 text-right font-mono font-medium tabular-nums">{formatPaise(b.pricing.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pager pagination={data.pagination} onPage={setPage} />
    </div>
  )
}
