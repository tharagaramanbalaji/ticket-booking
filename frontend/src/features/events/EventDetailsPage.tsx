import type { ReactNode } from 'react'
import { Link, useParams } from 'react-router'
import { Alert } from '../../components/ui/Alert'
import { Button } from '../../components/ui/Button'
import { AdminPanel } from '../admin/AdminPanel'
import { useAuth } from '../auth/auth-context'
import { BookingPanel } from '../bookings/BookingPanel'
import { formatEventTime, formatMoney, stampLine } from '../../lib/format'
import { usePageTitle } from '../../lib/page'
import { stockFor } from '../../lib/ticket-stock'
import { ApiError } from '../../services/api-client'
import { hasStarted, useEvent } from '../../services/events'

function Notice({ children }: { children: ReactNode }) {
  return (
    <p className="rounded-[4px] border-2 border-ink bg-stock/70 px-4 py-3 font-semibold">{children}</p>
  )
}

export function EventDetailsPage() {
  const { eventId = '' } = useParams()
  const { user } = useAuth()
  const event = useEvent(eventId)
  usePageTitle(event.data?.name ?? (event.isError ? 'Event not found' : undefined))

  if (event.isPending) {
    return (
      <>
        <p role="status" className="sr-only">
          Loading event…
        </p>
        <div aria-hidden className="h-80 animate-pulse rounded-md bg-rule/50 motion-reduce:animate-none" />
      </>
    )
  }

  if (event.isError) {
    if (event.error instanceof ApiError && event.error.status === 404) {
      return (
        <section className="py-10">
          <h1 className="font-display text-4xl font-extrabold">Event not found</h1>
          <p className="mt-2 max-w-prose text-ink-soft">
            This event does not exist or is no longer listed.
          </p>
          <Link to="/" className="mt-6 inline-block font-semibold underline">
            See all events
          </Link>
        </section>
      )
    }
    return (
      <div className="max-w-xl space-y-4">
        <Alert>{event.error.message}</Alert>
        <Button type="button" variant="quiet" onClick={() => event.refetch()}>
          Try again
        </Button>
      </div>
    )
  }

  const data = event.data
  const started = hasStarted(data)

  return (
    <section>
      <Link to="/" className="font-semibold text-ink-soft underline underline-offset-4 hover:text-ink">
        All events
      </Link>
      <article
        aria-labelledby="event-title"
        className={`relative mt-5 grid rounded-md md:grid-cols-[1fr_20rem] ${stockFor(data.category)}`}
      >
        <div className="px-6 py-7 sm:px-9 sm:py-9">
          <p className="font-stamp text-sm tracking-[0.12em] uppercase">
            {stampLine(data.category, formatEventTime(data.start_at, data.timezone))}
          </p>
          <h1 id="event-title" className="mt-3 font-display text-4xl leading-tight font-extrabold text-balance sm:text-5xl">
            {data.name}
          </h1>
          <p className="mt-2 text-lg">{data.venue}</p>
          {data.description && <p className="mt-6 max-w-prose leading-relaxed">{data.description}</p>}
          <p className="mt-6 text-2xl font-semibold tabular-nums">
            {formatMoney(data.ticket_price)}
            {data.ticket_price !== '0.00' && <span className="text-base font-normal text-ink-soft"> per ticket</span>}
          </p>
        </div>

        {/* Notches punched where the perforation meets the edges: top and bottom beside the
            stub on wide screens, left and right above it on narrow ones. */}
        <span aria-hidden className="absolute top-0 right-80 hidden size-7 translate-x-1/2 -translate-y-1/2 rounded-full bg-stock md:block" />
        <span aria-hidden className="absolute right-80 bottom-0 hidden size-7 translate-x-1/2 translate-y-1/2 rounded-full bg-stock md:block" />

        <aside className="relative border-t-2 border-dashed border-ink/55 px-6 py-7 md:border-t-0 md:border-l-2 sm:px-8">
          <span aria-hidden className="absolute top-0 left-0 size-7 -translate-x-1/2 -translate-y-1/2 rounded-full bg-stock md:hidden" />
          <span aria-hidden className="absolute top-0 right-0 size-7 translate-x-1/2 -translate-y-1/2 rounded-full bg-stock md:hidden" />
          <p data-testid="seats-left" className="tabular-nums">
            <span className="block font-stamp text-5xl leading-none font-bold">
              {data.available_seats === 0 ? 'Nil' : data.available_seats.toLocaleString('en-IN')}
            </span>
            <span
              className={`mt-2 block font-stamp text-xs tracking-[0.12em] uppercase ${
                data.available_seats <= 10 ? 'font-bold text-brand-dark' : ''
              }`}
            >
              {' '}
              of {data.total_seats.toLocaleString('en-IN')} seats left
            </span>
          </p>
          <div className="mt-5">
            {user?.role === 'admin' ? (
              <AdminPanel event={data} />
            ) : started ? (
              <Notice>This event has started, so booking is closed.</Notice>
            ) : data.available_seats === 0 ? (
              <Notice>Sold out. Every seat has been booked.</Notice>
            ) : (
              <BookingPanel event={data} />
            )}
          </div>
        </aside>
      </article>
    </section>
  )
}
