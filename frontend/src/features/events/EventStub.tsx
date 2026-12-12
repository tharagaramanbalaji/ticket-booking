import { useId, useRef, useState } from 'react'
import { Link } from 'react-router'
import { useAuth } from '../auth/auth-context'
import { BookingPanel } from '../bookings/BookingPanel'
import { formatEventTime, formatMoney, stampLine } from '../../lib/format'
import { stockFor } from '../../lib/ticket-stock'
import type { EventData } from '../../services/events'

const LOW_SEATS = 10

/** One event as a printed ticket. Book opens the choice of tickets on the ticket itself. */
export function EventStub({ event }: { event: EventData }) {
  const { user } = useAuth()
  const titleId = useId()
  const noteId = useId()
  const panelId = useId()
  const bookButton = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const isAdmin = user?.role === 'admin'
  const soldOut = event.available_seats === 0
  const low = !soldOut && event.available_seats <= LOW_SEATS

  function close() {
    setOpen(false)
    bookButton.current?.focus()
  }

  return (
    <article
      aria-labelledby={titleId}
      className={`relative grid grid-cols-[1fr_auto] rounded-md ${stockFor(event.category)}`}
    >
      {/* Notches punched where the perforation meets the edges, as on a real ticket. */}
      <span
        aria-hidden
        className="absolute top-0 right-28 size-5 translate-x-1/2 -translate-y-1/2 rounded-full bg-stock sm:right-40"
      />
      {!open && (
        <span
          aria-hidden
          className="absolute right-28 bottom-0 size-5 translate-x-1/2 translate-y-1/2 rounded-full bg-stock sm:right-40"
        />
      )}
      <div className="min-w-0 px-5 py-5 sm:px-6">
        <p className="font-stamp text-xs tracking-[0.12em] uppercase">
          {stampLine(event.category, formatEventTime(event.start_at, event.timezone))}
        </p>
        <h2 id={titleId} className="mt-2 font-display text-2xl leading-tight font-extrabold text-balance">
          <Link to={`/events/${event.id}`} className="hover:underline">
            {event.name}
          </Link>
        </h2>
        <p className="mt-1 text-ink-soft">{event.venue}</p>
        <p className="mt-3 text-lg font-semibold tabular-nums">
          {formatMoney(event.ticket_price)}
          {event.ticket_price !== '0.00' && <span className="text-sm font-normal text-ink-soft"> per ticket</span>}
        </p>
      </div>

      <div className="flex w-28 flex-col items-center justify-between gap-3 border-l-2 border-dashed border-ink/55 px-2.5 py-5 text-center sm:w-40 sm:px-3">
        <div>
          <p className="font-stamp text-3xl leading-none font-bold tabular-nums sm:text-4xl">
            {soldOut ? 'Nil' : event.available_seats.toLocaleString('en-IN')}
          </p>
          <p
            className={`mt-1.5 font-stamp text-xs tracking-[0.12em] uppercase ${low || soldOut ? 'font-bold text-brand-dark' : ''}`}
          >
            {soldOut ? 'Housefull' : low ? `Only ${event.available_seats} left` : 'seats left'}
          </p>
        </div>
        <div className="w-full">
          <button
            ref={bookButton}
            type="button"
            disabled={soldOut || isAdmin}
            aria-describedby={isAdmin ? noteId : undefined}
            aria-expanded={soldOut || isAdmin ? undefined : open}
            aria-controls={open ? panelId : undefined}
            onClick={() => (open ? close() : setOpen(true))}
            className="w-full rounded-[4px] bg-ink px-3 py-2 font-semibold text-stock transition-colors duration-150 hover:bg-brand aria-expanded:bg-transparent aria-expanded:text-ink aria-expanded:outline-2 aria-expanded:outline-ink aria-expanded:hover:bg-ink aria-expanded:hover:text-stock disabled:cursor-not-allowed disabled:bg-transparent disabled:text-ink-soft disabled:outline-2 disabled:outline-dashed disabled:outline-ink/40"
          >
            {/* While the choice is open, a second "Book" would invite booking twice. */}
            {soldOut ? 'Sold out' : open ? 'Close' : 'Book'}
          </button>
          {isAdmin && (
            <p id={noteId} className="mt-1.5 text-xs text-ink-soft">
              Admins cannot book tickets.
            </p>
          )}
        </div>
      </div>

      {open && (
        <div id={panelId} className="col-span-2 border-t-2 border-dashed border-ink/55 px-5 py-5 sm:px-6">
          <BookingPanel event={event} onClose={close} autoFocus />
        </div>
      )}
    </article>
  )
}
