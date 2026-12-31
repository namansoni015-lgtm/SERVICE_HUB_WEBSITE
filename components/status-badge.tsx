import { cn } from '@/lib/utils'

export function StatusBadge({ status }: { status: 'confirmed' | 'cancelled' }) {
  return (
    <span
      className={cn(
        'inline-flex rounded-sm border px-1.5 py-0.5 font-mono text-xs font-medium uppercase tracking-wider',
        status === 'confirmed' ? 'border-primary text-primary' : 'border-destructive text-destructive',
      )}
    >
      {status}
    </span>
  )
}
