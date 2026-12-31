import type { SUPPLIER } from '@/shared/gst'

export interface Service {
  id: string
  slug: string
  name: string
  category: string
  description: string
  durationMinutes: number
  unitLabel: string
  pricePaise: number
  gstRate: number
  sacCode: string
}

export interface Pricing {
  unitPrice: number
  quantity: number
  gstRate: number
  supplyType: 'intra-state' | 'inter-state'
  taxableValue: number
  cgst: number
  sgst: number
  igst: number
  totalTax: number
  total: number
}

export interface Booking {
  id: string
  serviceId: string
  service: { name: string; sacCode: string; unitLabel: string; durationMinutes: number }
  date: string
  slot: string
  customer: {
    name: string
    phone: string
    email: string
    stateCode: string
    address: string
    gstin?: string
  }
  notes: string | null
  pricing: Pricing
  invoiceNumber: string | null
  status: 'confirmed' | 'cancelled'
  createdAt: string
  cancelledAt: string | null
  supplier: typeof SUPPLIER
}

export interface User {
  id: string
  name: string
  email: string
}

export interface Pagination {
  page: number
  limit: number
  total: number
  totalPages: number
}

export interface FieldIssue {
  path: string
  message: string
}

export class ApiClientError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details?: FieldIssue[],
  ) {
    super(message)
  }
}

async function handle<T>(res: Response): Promise<T> {
  if (res.status === 204) return undefined as T
  const body = await res.json().catch(() => null)
  if (!res.ok) {
    throw new ApiClientError(
      res.status,
      body?.error?.code ?? 'UNKNOWN',
      body?.error?.message ?? 'Request failed.',
      Array.isArray(body?.error?.details) ? body.error.details : undefined,
    )
  }
  return body as T
}

export const fetcher = <T>(url: string) =>
  fetch(url, { credentials: 'include' }).then((res) => handle<T>(res))

export function apiSend<T>(url: string, method: 'POST' | 'PATCH', body?: unknown) {
  return fetch(url, {
    method,
    credentials: 'include',
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  }).then((res) => handle<T>(res))
}

export function fieldErrors(error: unknown) {
  const map: Record<string, string> = {}
  if (error instanceof ApiClientError) {
    for (const issue of error.details ?? []) map[issue.path] ??= issue.message
  }
  return map
}

export function safeNextPath(value: string | null) {
  return value && value.startsWith('/') && !value.startsWith('//') ? value : '/bookings'
}
