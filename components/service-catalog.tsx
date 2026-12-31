'use client'

import Link from 'next/link'
import { useState } from 'react'
import useSWR from 'swr'
import { ArrowUpRight, Clock } from 'lucide-react'
import { fetcher, type Pagination, type Service } from '@/lib/api'
import { formatPaise } from '@/shared/gst'
import { cn } from '@/lib/utils'
import { Pager } from './pager'

interface ServicesResponse {
  data: Service[]
  pagination: Pagination
  meta: { categories: string[] }
}

export function ServiceCatalog() {
  const [page, setPage] = useState(1)
  const [category, setCategory] = useState<string | null>(null)
  const params = new URLSearchParams({ page: String(page), limit: '6' })
  if (category) params.set('category', category)
  const { data, error, isLoading } = useSWR<ServicesResponse>(`/api/services?${params}`, fetcher, {
    keepPreviousData: true,
  })

  const categories = data?.meta.categories ?? []

  return (
    <section aria-labelledby="catalog-heading" className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h2 id="catalog-heading" className="text-lg font-semibold">
          Rate card
        </h2>
        <div role="group" aria-label="Filter by category" className="flex flex-wrap gap-2">
          {[null, ...categories].map((c) => (
            <button
              key={c ?? 'all'}
              type="button"
              aria-pressed={category === c}
              onClick={() => {
                setCategory(c)
                setPage(1)
              }}
              className={cn(
                'rounded-full border px-3 py-1 text-sm font-medium transition-colors',
                category === c
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-input bg-card text-muted-foreground hover:text-foreground',
              )}
            >
              {c ?? 'All'}
            </button>
          ))}
        </div>
      </div>

      {error ? (
        <p role="alert" className="rounded-md border border-destructive/40 bg-card p-4 text-sm text-destructive">
          Could not load services: {error.message}
        </p>
      ) : (
        <ul className={cn('grid gap-px overflow-hidden rounded-lg border border-border bg-border md:grid-cols-2 lg:grid-cols-3', isLoading && 'opacity-60')}>
          {(data?.data ?? Array.from({ length: 6 }, () => null)).map((service, i) =>
            service ? (
              <li key={service.id} className="bg-card">
                <Link
                  href={`/services/${service.id}`}
                  className="group flex h-full flex-col gap-4 p-5 transition-colors hover:bg-secondary/60 focus-visible:bg-secondary/60"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex flex-col gap-1">
                      <span className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
                        {service.category} · SAC {service.sacCode}
                      </span>
                      <h3 className="text-pretty font-semibold leading-snug">{service.name}</h3>
                    </div>
                    <ArrowUpRight
                      className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-primary"
                      aria-hidden
                    />
                  </div>
                  <p className="text-pretty text-sm leading-relaxed text-muted-foreground">{service.description}</p>
                  <div className="mt-auto flex items-end justify-between gap-3 border-t border-dashed border-border pt-4">
                    <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
                      <Clock className="size-4" aria-hidden />
                      {service.durationMinutes} min
                    </span>
                    <span className="text-right">
                      <span className="block font-mono text-lg font-semibold tabular-nums">
                        {formatPaise(service.pricePaise)}
                      </span>
                      <span className="block text-xs text-muted-foreground">
                        per {service.unitLabel} + {service.gstRate}% GST
                      </span>
                    </span>
                  </div>
                </Link>
              </li>
            ) : (
              <li key={i} className="h-52 animate-pulse bg-card" aria-hidden />
            ),
          )}
        </ul>
      )}

      {data && <Pager pagination={data.pagination} onPage={setPage} />}
    </section>
  )
}
