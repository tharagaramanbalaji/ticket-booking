import { useParams } from 'react-router'
import { useAuth } from '../auth/auth-context'
import { BackLink, EventLoader, Notice } from '../events/EventLoader'
import { imageFor } from '../../lib/event-image'
import { formatEventTime, formatMoney } from '../../lib/format'
import { hasStarted } from '../../services/events'
import { BookingPanel } from './BookingPanel'

/** Checkout for one event: choose the tickets on the left, with what is being booked beside them. */
export function BookingPage() {
  const { eventId = '' } = useParams()
  const { user } = useAuth()

  return (
    <EventLoader eventId={eventId} title={(event) => `Book ${event.name}`}>
      {(event) => (
        <section className="mx-auto max-w-5xl">
          <BackLink to={`/events/${event.id}`}>Back to the event</BackLink>
          <h1 className="mt-4 text-3xl font-bold sm:text-4xl">Book tickets</h1>

          <div className="mt-8 grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_22rem]">
            <div className="rounded-xl border border-rule bg-paper p-6 sm:p-8">
              {user?.role === 'admin' ? (
                <Notice>Admins manage events but cannot book tickets.</Notice>
              ) : hasStarted(event) ? (
                <Notice>This event has started, so booking is closed.</Notice>
              ) : event.available_seats === 0 ? (
                <Notice>Sold out. Every seat has been booked.</Notice>
              ) : (
                <BookingPanel event={event} />
              )}
            </div>

            <section aria-labelledby="order-summary" className="overflow-hidden rounded-xl border border-rule bg-paper">
              <img
                src={imageFor(event.category)}
                alt=""
                width={640}
                height={360}
                className="aspect-video w-full object-cover outline-1 -outline-offset-1 outline-black/10"
              />
              <div className="p-6">
                <h2 id="order-summary" className="text-sm font-semibold text-ink-soft">
                  Order summary
                </h2>
                <p className="mt-2 text-lg leading-snug font-bold text-balance">{event.name}</p>
                <p className="mt-2 text-sm">{formatEventTime(event.start_at, event.timezone)}</p>
                <p className="text-sm text-ink-soft">{event.venue}</p>
                <div className="mt-5 flex items-baseline justify-between border-t border-rule pt-4 text-sm">
                  <span className="text-ink-soft">Price per ticket</span>
                  <span className="font-semibold tabular-nums">{formatMoney(event.ticket_price)}</span>
                </div>
                <p data-testid="seats-left" className="mt-2 text-sm text-ink-soft tabular-nums">
                  {event.available_seats.toLocaleString('en-IN')} of {event.total_seats.toLocaleString('en-IN')} seats left
                </p>
              </div>
            </section>
          </div>
        </section>
      )}
    </EventLoader>
  )
}
