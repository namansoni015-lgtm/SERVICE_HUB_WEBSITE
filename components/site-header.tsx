'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useSWRConfig } from 'swr'
import { apiSend } from '@/lib/api'
import { useSession } from '@/lib/use-session'
import { cn } from '@/lib/utils'

const NAV = [
  { href: '/', label: 'Services' },
  { href: '/bookings', label: 'My bookings' },
]

export function SiteHeader() {
  const pathname = usePathname()
  const router = useRouter()
  const { user, isLoading } = useSession()
  const { mutate } = useSWRConfig()

  async function signOut() {
    await apiSend('/api/auth/logout', 'POST')
    await mutate(() => true, undefined, { revalidate: true })
    router.push('/')
  }

  return (
    <header className="border-b border-border bg-card print:hidden">
      <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-4 md:px-8">
        <Link href="/" className="flex items-baseline gap-2">
          <span className="font-mono text-sm font-semibold uppercase tracking-widest text-primary">
            Ledgerline
          </span>
          <span className="hidden text-xs text-muted-foreground sm:inline">services · GST invoices</span>
        </Link>

        <nav aria-label="Main" className="flex items-center gap-1 text-sm">
          {NAV.map((item) => {
            const active = item.href === '/' ? pathname === '/' || pathname.startsWith('/services') : pathname.startsWith(item.href)
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'rounded-md px-3 py-2 font-medium text-muted-foreground transition-colors hover:text-foreground',
                  active && 'bg-secondary text-foreground',
                )}
              >
                {item.label}
              </Link>
            )
          })}
          <span className="mx-2 h-5 w-px bg-border" aria-hidden />
          {isLoading ? (
            <span className="w-20" />
          ) : user ? (
            <div className="flex items-center gap-3">
              <span className="hidden max-w-40 truncate text-muted-foreground md:inline">{user.email}</span>
              <button
                type="button"
                onClick={signOut}
                className="rounded-md px-3 py-2 font-medium text-foreground hover:bg-secondary"
              >
                Sign out
              </button>
            </div>
          ) : (
            <Link
              href={`/login?next=${encodeURIComponent(pathname)}`}
              className="rounded-md bg-primary px-3 py-2 font-medium text-primary-foreground hover:bg-primary/90"
            >
              Sign in
            </Link>
          )}
        </nav>
      </div>
    </header>
  )
}
