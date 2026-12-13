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
      className={`rounded-lg border bg-paper px-4 py-2 text-sm font-semibold no-underline transition-[border-color,background-color,scale] duration-150 ease-snap ${
        enabled
          ? 'border-field hover:border-ink hover:bg-stock active:scale-[0.97]'
          : 'pointer-events-none border-rule text-ink-soft'
      }`}
    >
      {label}
    </Link>
  )
  return (
    <nav aria-label="Pages" className="mt-8 flex items-center justify-center gap-4">
      {edge(page - 1, 'Previous page', page > 1)}
      <p className="text-sm text-ink-soft tabular-nums">
        Page {page} of {totalPages}
      </p>
      {edge(page + 1, 'Next page', page < totalPages)}
    </nav>
  )
}
