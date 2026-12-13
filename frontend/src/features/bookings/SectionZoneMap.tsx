import type { KeyboardEvent } from 'react'
import { Link } from 'react-router'
import { formatMoney } from '../../lib/format'
import type { EventSection } from '../../services/events'

const TIER_SURFACES = [
  'bg-[#5c1b18] text-white', // Fanpit / stage-front (12.92:1 contrast)
  'bg-[#8c2822] text-white', // VIP / mid-front (8.60:1 contrast)
  'bg-[#a63129] text-white', // Gold / mid-back (6.79:1 contrast)
  'bg-[#bd3a2c] text-white', // GA / back floor (5.52:1 contrast)
]

function tierBg(idx: number, total: number, soldOut: boolean): string {
  if (soldOut) return 'bg-stock text-ink-soft cursor-not-allowed'
  if (idx === total - 1 && total >= 2) return TIER_SURFACES[3]
  return TIER_SURFACES[Math.min(idx, TIER_SURFACES.length - 1)]
}

function availabilityLabel(seats: number): string {
  if (seats === 0) return 'Sold out'
  if (seats === 1) return '1 seat left'
  return `${seats.toLocaleString('en-IN')} seats left`
}

/** Architectural Stage & Venue Zone floor inspired by live arena/auditorium layouts. */
export function SectionZoneMap({
  sections,
  selectedId,
  onSelect,
  linkTo,
}: {
  sections: EventSection[]
  selectedId?: string
  onSelect?: (section: EventSection) => void
  linkTo?: (section: EventSection) => string
}) {
  const isRadio = Boolean(onSelect)
  const hasSelection = isRadio && sections.some((s) => s.id === selectedId && s.available_seats > 0)

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (!onSelect) return
    const forward = e.key === 'ArrowDown' || e.key === 'ArrowRight'
    const backward = e.key === 'ArrowUp' || e.key === 'ArrowLeft'
    if (!forward && !backward) return
    const available = sections.filter((s) => s.available_seats > 0)
    if (available.length === 0) return
    e.preventDefault()
    const currentIdx = available.findIndex((s) => s.id === selectedId)
    const step = forward ? 1 : -1
    const nextIdx = currentIdx === -1 ? 0 : (currentIdx + step + available.length) % available.length
    onSelect(available[nextIdx])
  }

  function stateClasses(section: EventSection): string {
    const soldOut = section.available_seats === 0
    if (soldOut) return 'opacity-80'
    if (isRadio) {
      const selected = section.id === selectedId
      if (selected) return 'ring-3 ring-inset ring-white shadow-inner'
      if (hasSelection) return 'opacity-75 hover:opacity-100'
    }
    return 'hover:brightness-105'
  }

  function renderZone(section: EventSection, idx: number, layoutClass: string, innerClass: string) {
    const soldOut = section.available_seats === 0
    const selected = isRadio && section.id === selectedId && !soldOut
    const base = `${layoutClass} ${tierBg(idx, sections.length, soldOut)} ${stateClasses(section)} text-center transition-[opacity,filter,box-shadow,scale] duration-150 ease-snap focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-inset focus-visible:ring-ink`

    const body = (
      <span className={innerClass}>
        <span className="min-w-0">
          <span className="flex flex-wrap items-center justify-center gap-2">
            <span className="text-sm font-bold tracking-wider uppercase">{section.name}</span>
            {selected && (
              <span className="inline-flex items-center gap-1 rounded-full bg-white px-2 py-0.5 text-[11px] font-bold text-ink">
                <svg aria-hidden viewBox="0 0 16 16" className="size-3">
                  <path
                    d="m3.5 8.2 3 3 6-6.2"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
                Selected
              </span>
            )}
          </span>
          <span
            className={`mt-0.5 block text-xs font-medium tabular-nums ${
              soldOut ? 'text-ink-soft' : 'text-white/90'
            }`}
          >
            {availabilityLabel(section.available_seats)}
          </span>
        </span>
        <span className="text-base font-bold tabular-nums">{formatMoney(section.ticket_price)}</span>
      </span>
    )

    if (isRadio) {
      return (
        <button
          key={section.id}
          type="button"
          role="radio"
          aria-checked={selected}
          disabled={soldOut}
          onClick={() => onSelect?.(section)}
          className={`${base} not-disabled:active:scale-[0.99]`}
        >
          {body}
        </button>
      )
    }

    if (linkTo && !soldOut) {
      return (
        <Link key={section.id} to={linkTo(section)} className={`${base} no-underline`}>
          {body}
        </Link>
      )
    }

    return (
      <div key={section.id} className={base}>
        {body}
      </div>
    )
  }

  const hasFrontBay = sections.length >= 3
  const remainingStart = hasFrontBay ? 2 : 0

  return (
    <div
      role={isRadio ? 'radiogroup' : 'region'}
      aria-label="Venue zones"
      onKeyDown={isRadio ? onKeyDown : undefined}
      className="mx-auto w-full max-w-md select-none"
    >
      <div className="mx-auto w-48 rounded-t-xl bg-ink px-6 py-2 text-center text-xs font-bold tracking-[0.22em] text-white uppercase sm:w-56">
        Stage
      </div>

      <div className="overflow-hidden rounded-2xl border border-ink/15 bg-white shadow-sm">
        {hasFrontBay && (
          <div className="grid grid-cols-[1fr_minmax(11rem,58%)_1fr] grid-rows-[auto_auto] border-b-2 border-white">
            {renderZone(
              sections[0],
              0,
              'col-start-2 row-start-1 z-10 rounded-b-xl ring-2 ring-white px-4 py-3',
              'flex flex-col items-center justify-center gap-0.5 text-center',
            )}
            {renderZone(
              sections[1],
              1,
              'col-span-full row-start-1 row-end-3 grid grid-rows-subgrid',
              'row-start-2 flex min-h-[4.75rem] flex-col items-center justify-center gap-0.5 px-5 py-4 text-center',
            )}
          </div>
        )}

        {sections.slice(remainingStart).map((section, offset) => {
          const idx = remainingStart + offset
          const isBackFloor = idx === sections.length - 1
          return renderZone(
            section,
            idx,
            `block w-full ${idx > remainingStart ? 'border-t-2 border-white' : ''} ${
              isBackFloor ? 'min-h-32 px-5 py-7 sm:min-h-36' : 'min-h-[4.75rem] px-5 py-4'
            }`,
            'flex flex-col items-center justify-center gap-0.5 text-center',
          )
        })}
      </div>
    </div>
  )
}
