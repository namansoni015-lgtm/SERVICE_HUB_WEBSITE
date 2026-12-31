import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { Pagination } from '@/lib/api'

export function Pager({ pagination, onPage }: { pagination: Pagination; onPage: (page: number) => void }) {
  const { page, totalPages, total } = pagination
  return (
    <nav aria-label="Pagination" className="flex items-center justify-between gap-4 border-t border-border pt-4 text-sm">
      <p className="font-mono text-muted-foreground">
        Page {page} of {totalPages} · {total} total
      </p>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => onPage(page - 1)}
          disabled={page <= 1}
          className="flex items-center gap-1 rounded-md border border-input bg-card px-3 py-2 font-medium disabled:opacity-40"
        >
          <ChevronLeft className="size-4" aria-hidden />
          Previous
        </button>
        <button
          type="button"
          onClick={() => onPage(page + 1)}
          disabled={page >= totalPages}
          className="flex items-center gap-1 rounded-md border border-input bg-card px-3 py-2 font-medium disabled:opacity-40"
        >
          Next
          <ChevronRight className="size-4" aria-hidden />
        </button>
      </div>
    </nav>
  )
}
