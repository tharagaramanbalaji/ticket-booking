import { useId } from 'react'
import { Link } from 'react-router'
import { buttonStyles } from '../../components/ui/button-styles'
import { useAuth } from '../auth/auth-context'
import { imageFor } from '../../lib/event-image'
import { formatEventTime, formatMoney } from '../../lib/format'
import type { EventData } from '../../services/events'

const LOW_SEATS = 10

function seatsLeft(seats: number): string {
  if (seats === 0) return 'No seats left'
  if (seats <= LOW_SEATS) return `Only ${seats} ${seats === 1 ? 'seat' : 'seats'} left`
  return `${seats.toLocaleString('en-IN')} seats left`
}

/** One event in the list: its picture, the facts needed to choose, and the way to book. */
export function EventCard({ event }: { event: EventData }) {
  const { user } = useAuth()
  const titleId = useId()
  const noteId = useId()
  const isAdmin = user?.role === 'admin'
  const soldOut = event.available_seats === 0
  const low = !soldOut && event.available_seats <= LOW_SEATS
  const sections = event.sections ?? []
  const hasSections = sections.length >= 2
  const pricesVary = hasSections && new Set(sections.map((s) => s.ticket_price)).size > 1

  return (
    <article
      aria-labelledby={titleId}
      className="group relative grid overflow-hidden rounded-xl border border-rule bg-paper transition-[border-color] duration-150 hover:border-field sm:grid-cols-[16rem_minmax(0,1fr)] lg:grid-cols-[20rem_minmax(0,1fr)]"
    >
      <div className="overflow-hidden bg-stock outline-1 -outline-offset-1 outline-black/10 sm:min-h-52">
        <img
          src={imageFor(event.category)}
          alt=""
          width={640}
          height={360}
          className="aspect-video size-full object-cover transition-transform duration-150 ease-snap motion-safe:group-hover:scale-[1.015] motion-reduce:transition-none sm:aspect-auto"
        />
      </div>

      <div className="flex min-w-0 flex-col p-5 sm:px-6">
        <p className="text-sm font-semibold text-brand-dark">{formatEventTime(event.start_at, event.timezone)}</p>
        <h2 id={titleId} className="mt-1.5 text-xl leading-snug font-bold text-balance">
          {/* The whole card leads to the event; the stretched link keeps one tab stop for it. */}
          <Link to={`/events/${event.id}`} className="no-underline after:absolute after:inset-0 hover:underline">
            {event.name}
          </Link>
        </h2>
        <p className="mt-1 text-ink-soft">{event.venue}</p>
        <p className="mt-3 flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-stock px-2.5 py-1 text-xs font-semibold text-ink-soft capitalize">
            {event.category}
          </span>
          {hasSections && (
            <span className="rounded-full bg-brand-soft px-2.5 py-1 text-xs font-semibold text-brand-dark">
              {sections.length} zones
            </span>
          )}
        </p>

        <div className="mt-auto flex flex-wrap items-end justify-between gap-x-6 gap-y-3 pt-5">
          <div>
            <p className="text-lg font-bold tabular-nums">
              {pricesVary && event.ticket_price !== '0.00' && (
                <span className="text-sm font-normal text-ink-soft">From </span>
              )}
              {formatMoney(event.ticket_price)}
              {event.ticket_price !== '0.00' && <span className="text-sm font-normal text-ink-soft"> per ticket</span>}
            </p>
            <p className={`text-sm tabular-nums ${low || soldOut ? 'font-semibold text-brand-dark' : 'text-ink-soft'}`}>
              {seatsLeft(event.available_seats)}
            </p>
          </div>
          <div className="relative z-10 text-end">
            {soldOut || isAdmin ? (
              <button
                type="button"
                disabled
                aria-describedby={isAdmin ? noteId : undefined}
                className="cursor-not-allowed rounded-lg border border-transparent bg-rule px-5 py-2.5 font-semibold text-ink-soft"
              >
                {soldOut ? 'Sold out' : 'Book tickets'}
              </button>
            ) : (
              <Link to={`/events/${event.id}/book`} className={buttonStyles()}>
                Book tickets
              </Link>
            )}
            {isAdmin && (
              <p id={noteId} className="mt-1.5 text-xs text-ink-soft">
                Admins cannot book tickets.
              </p>
            )}
          </div>
        </div>
      </div>
    </article>
  )
}
