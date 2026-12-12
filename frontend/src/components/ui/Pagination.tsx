import { Link } from 'react-router'

interface PaginationProps {
  page: number
  totalPages: number
  /** The address of a given page, keeping every other part of the current query. */
  hrefFor: (page: number) => string
}

export function Pagination({ page, totalPages, hrefFor }: PaginationProps) {
  if (totalPages <= 1) return null
  const edge = (target: number, label: string, enabled: boolean) => (
    <Link
      to={enabled ? hrefFor(target) : '#'}
      aria-disabled={!enabled}
      tabIndex={enabled ? undefined : -1}
      onClick={(e) => !enabled && e.preventDefault()}
      className={`rounded-[4px] border-2 px-4 py-2 font-semibold ${
        enabled ? 'border-ink hover:bg-ink hover:text-stock' : 'pointer-events-none border-rule text-ink-soft'
      }`}
    >
      {label}
    </Link>
  )
  return (
    <nav aria-label="Pages" className="mt-8 flex items-center justify-center gap-4">
      {edge(page - 1, 'Previous page', page > 1)}
      <p className="font-stamp text-sm tracking-[0.08em]">
        Page {page} of {totalPages}
      </p>
      {edge(page + 1, 'Next page', page < totalPages)}
    </nav>
  )
}
