import { useEffect, useRef, useState } from 'react'
import { Alert } from '../../components/ui/Alert'
import { Button } from '../../components/ui/Button'
import { buttonStyles } from '../../components/ui/button-styles'
import { formatEventTime, formatMoney, isPast } from '../../lib/format'
import { bookingReference, useCancelBooking, type Booking } from '../../services/bookings'

/** One of the customer's bookings: what they booked, its status and its reference. */
export function BookingStub({ booking }: { booking: Booking }) {
  const titleId = `booking-${booking.id}`
  const cancelled = booking.status === 'cancelled'
  const started = isPast(booking.event.start_at)
  const [confirming, setConfirming] = useState(false)
  const cancelButton = useRef<HTMLButtonElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const [announcement, setAnnouncement] = useState('')
  const cancel = useCancelBooking(booking.id, booking.event.id)
  // Where focus goes once the confirmation closes, set just before closing it.
  const focusAfterClose = useRef<'cancel-button' | 'heading' | null>(null)

  useEffect(() => {
    if (confirming || !focusAfterClose.current) return
    // Keeping returns to the Cancel booking button; cancelling removes it, so the heading takes focus.
    ;(focusAfterClose.current === 'heading' ? heading : cancelButton).current?.focus()
    focusAfterClose.current = null
  }, [confirming, cancelled])

  function keep() {
    focusAfterClose.current = 'cancel-button'
    setConfirming(false)
    cancel.reset()
  }

  function confirmCancel() {
    cancel.mutate(undefined, {
      onSuccess: () => {
        focusAfterClose.current = 'heading'
        setConfirming(false)
        setAnnouncement('Booking cancelled.')
      },
    })
  }

  return (
    <article
      aria-labelledby={titleId}
      className={`grid rounded-xl border border-rule bg-paper sm:grid-cols-[minmax(0,1fr)_14rem] ${cancelled ? 'text-ink-soft' : ''}`}
    >
      <div className="min-w-0 p-5 sm:p-6">
        <p className={`text-sm font-semibold ${cancelled ? '' : 'text-brand-dark'}`}>
          {formatEventTime(booking.event.start_at, booking.event.timezone)}
        </p>
        <h2
          ref={heading}
          id={titleId}
          tabIndex={-1}
          className="mt-1.5 text-xl leading-snug font-bold text-balance"
        >
          {booking.event.name}
        </h2>
        <p className="mt-1 text-ink-soft">{booking.event.venue}</p>
        <p className="mt-3 font-semibold tabular-nums">
          {booking.section_name ? `${booking.section_name} · ` : ''}
          {booking.tickets} {booking.tickets === 1 ? 'ticket' : 'tickets'} · {formatMoney(booking.total_price)}
        </p>
        {booking.event.archived_at && (
          <p className="mt-2 text-sm font-semibold text-brand-dark">The organiser has removed this event.</p>
        )}
        <p role="status" className="mt-2 text-sm font-semibold empty:hidden">
          {announcement}
        </p>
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
            className={buttonStyles({
              variant: 'quiet',
              size: 'sm',
              className: 'mt-4 whitespace-nowrap hover:border-brand hover:text-brand-dark',
            })}
          >
            Cancel booking
          </button>
        )}
      </div>

      <div className="flex flex-row-reverse items-center justify-between gap-3 border-t border-rule p-5 sm:flex-col sm:items-start sm:border-t-0 sm:border-l sm:p-6">
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${
            cancelled ? 'bg-stock text-ink-soft' : 'bg-success-soft text-success'
          }`}
        >
          <span aria-hidden className={`size-1.5 rounded-full ${cancelled ? 'bg-field' : 'bg-success'}`} />
          {cancelled ? 'Cancelled' : 'Confirmed'}
        </span>
        <div>
          <p className="text-xs text-ink-soft">Reference</p>
          <p className={`text-lg font-bold tracking-[0.08em] tabular-nums ${cancelled ? 'line-through' : ''}`}>
            {bookingReference(booking)}
          </p>
        </div>
      </div>

      {confirming && !cancelled && (
        <div className="reveal space-y-4 border-t border-rule bg-stock/60 p-5 sm:col-span-2 sm:p-6">
          <p className="font-semibold">
            Cancel {booking.tickets === 1 ? 'this ticket' : `these ${booking.tickets} tickets`}? This cannot be undone.
          </p>
          {cancel.isError && <Alert>{cancel.error.message}</Alert>}
          <div className="flex flex-wrap gap-3">
            <Button type="button" onClick={confirmCancel} disabled={cancel.isPending}>
              {cancel.isPending
                ? 'Cancelling…'
                : booking.tickets === 1
                  ? 'Cancel ticket'
                  : `Cancel ${booking.tickets} tickets`}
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
