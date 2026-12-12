import { useRef, useState } from 'react'
import { Alert } from '../../components/ui/Alert'
import { Button } from '../../components/ui/Button'
import { formatEventTime, formatMoney, isPast, stampLine } from '../../lib/format'
import { bookingReference, useCancelBooking, type Booking } from '../../services/bookings'

/** The customer's kept half of a ticket: what they booked, its status and its reference. */
export function BookingStub({ booking }: { booking: Booking }) {
  const titleId = `booking-${booking.id}`
  const cancelled = booking.status === 'cancelled'
  const started = isPast(booking.event.start_at)
  const [confirming, setConfirming] = useState(false)
  const cancelButton = useRef<HTMLButtonElement>(null)
  const cancel = useCancelBooking(booking.id, booking.event.id)

  function keep() {
    setConfirming(false)
    cancel.reset()
    // Back to where the visitor was, rather than the top of the page.
    requestAnimationFrame(() => cancelButton.current?.focus())
  }

  return (
    <article
      aria-labelledby={titleId}
      className={`grid grid-cols-[1fr_auto] rounded-md border-2 bg-stock ${cancelled ? 'border-ink/40 text-ink-soft' : 'border-ink'}`}
    >
      <div className="min-w-0 px-5 py-5 sm:px-6">
        <p className="font-stamp text-xs tracking-[0.12em] uppercase">
          {stampLine(formatEventTime(booking.event.start_at, booking.event.timezone))}
        </p>
        <h2 id={titleId} className="mt-2 font-display text-2xl leading-tight font-extrabold text-balance">
          {booking.event.name}
        </h2>
        <p className="mt-1 text-ink-soft">{booking.event.venue}</p>
        <p className="mt-3 font-semibold tabular-nums">
          {booking.tickets} {booking.tickets === 1 ? 'ticket' : 'tickets'} · {formatMoney(booking.total_price)}
        </p>
        {booking.event.archived_at && (
          <p className="mt-2 text-sm font-semibold text-brand-dark">The organiser has removed this event.</p>
        )}
        {!cancelled && started && (
          <p className="mt-2 text-sm text-ink-soft">
            This event has started, so the booking can no longer be cancelled.
          </p>
        )}
        {!cancelled && !started && !confirming && (
          <button
            ref={cancelButton}
            type="button"
            onClick={() => setConfirming(true)}
            className="mt-4 rounded-[4px] px-1 font-semibold text-ink-soft underline underline-offset-4 hover:text-brand-dark"
          >
            Cancel booking
          </button>
        )}
      </div>

      <div className="flex w-32 flex-col items-center justify-between gap-3 border-l-2 border-dashed border-ink/55 px-3 py-5 text-center sm:w-40">
        <span
          className={`-rotate-6 rounded-[3px] border-2 px-2 py-0.5 font-stamp text-xs font-bold tracking-[0.14em] uppercase ${
            cancelled ? 'border-ink-soft text-ink-soft' : 'border-success text-success'
          }`}
        >
          {cancelled ? 'Cancelled' : 'Confirmed'}
        </span>
        <div>
          <p className="font-stamp text-[0.65rem] tracking-[0.12em] text-ink-soft">REFERENCE</p>
          <p className={`font-stamp text-lg font-bold tracking-[0.1em] ${cancelled ? 'line-through' : ''}`}>
            {bookingReference(booking)}
          </p>
        </div>
      </div>

      {confirming && !cancelled && (
        <div className="col-span-2 space-y-4 border-t-2 border-dashed border-ink/55 px-5 py-5 sm:px-6">
          <p className="font-semibold">
            Cancel {booking.tickets === 1 ? 'this ticket' : `these ${booking.tickets} tickets`}? This cannot be undone.
          </p>
          {cancel.isError && <Alert>{cancel.error.message}</Alert>}
          <div className="flex flex-wrap gap-3">
            <Button type="button" onClick={() => cancel.mutate()} disabled={cancel.isPending}>
              {cancel.isPending ? 'Cancelling…' : 'Yes, cancel'}
            </Button>
            <Button type="button" variant="quiet" autoFocus onClick={keep}>
              Keep booking
            </Button>
          </div>
        </div>
      )}
    </article>
  )
}
