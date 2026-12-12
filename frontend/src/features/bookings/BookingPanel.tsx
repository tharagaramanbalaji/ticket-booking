import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { Alert } from '../../components/ui/Alert'
import { Button } from '../../components/ui/Button'
import { formatMoney, totalPrice } from '../../lib/format'
import { bookingReference, useBookTickets, type Booking } from '../../services/bookings'
import type { EventData } from '../../services/events'

interface BookingPanelProps {
  event: EventData
  /** Shown as "Not now" when the panel can be closed, as on a ticket in the list. */
  onClose?: () => void
  autoFocus?: boolean
}

/** Choose how many tickets, see the total, then confirm. */
export function BookingPanel({ event, onClose, autoFocus = false }: BookingPanelProps) {
  const book = useBookTickets(event.id)
  const inputId = useId()
  const messageId = useId()
  const input = useRef<HTMLInputElement>(null)
  const [value, setValue] = useState('1')
  const [problem, setProblem] = useState<string>()
  const [booked, setBooked] = useState<Booking>()

  const max = event.available_seats
  const tickets = Number.parseInt(value, 10)
  const valid = Number.isInteger(tickets) && tickets >= 1 && tickets <= max

  useEffect(() => {
    if (autoFocus) input.current?.focus()
  }, [autoFocus])

  function change(next: number) {
    setValue(String(Math.min(Math.max(next, 1), max)))
    setProblem(undefined)
  }

  function submit(e: FormEvent) {
    e.preventDefault()
    if (!valid) {
      setProblem(
        !Number.isInteger(tickets) || tickets < 1
          ? 'Choose at least 1 ticket.'
          : `Only ${max} ${max === 1 ? 'seat is' : 'seats are'} left.`,
      )
      return
    }
    book.mutate(tickets, {
      onSuccess: (booking) => {
        setBooked(booking)
        setValue('1')
      },
    })
  }

  if (booked) {
    return (
      <div className="space-y-3">
        {/* The kept half of the ticket: what was booked, then the reference behind a tear. */}
        <div role="status" className="rounded-[4px] border-2 border-ink bg-stock">
          <div className="flex items-start justify-between gap-3 px-4 py-3">
            <p className="font-semibold">
              Booked: {booked.tickets} {booked.tickets === 1 ? 'ticket' : 'tickets'} for{' '}
              {formatMoney(booked.total_price)}.
            </p>
            <span
              aria-hidden
              className="-rotate-6 rounded-[3px] border-2 border-success px-2 py-0.5 font-stamp text-sm font-bold tracking-[0.16em] text-success"
            >
              BOOKED
            </span>
          </div>
          <div className="border-t-2 border-dashed border-ink/55 px-4 py-3">
            <p className="font-stamp text-xs tracking-[0.12em] text-ink-soft">BOOKING REFERENCE</p>
            <p className="mt-0.5 font-stamp text-2xl font-bold tracking-[0.12em]">{bookingReference(booked)}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            setBooked(undefined)
            book.reset()
          }}
          className="font-semibold underline underline-offset-4"
        >
          Book more tickets
        </button>
      </div>
    )
  }

  const stepper =
    'grid size-11 place-items-center rounded-[4px] border-2 border-ink text-xl font-semibold hover:bg-ink hover:text-stock disabled:cursor-not-allowed disabled:border-rule disabled:text-ink-soft disabled:hover:bg-transparent'

  return (
    <form noValidate onSubmit={submit} className="space-y-4">
      {book.isError && <Alert>{book.error.message}</Alert>}
      <div>
        <label htmlFor={inputId} className="mb-1.5 block font-semibold">
          Tickets
        </label>
        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label="Fewer tickets"
            disabled={!(tickets > 1)}
            onClick={() => change(tickets - 1)}
            className={stepper}
          >
            <svg aria-hidden viewBox="0 0 16 16" className="size-4"><path d="M3 8h10" stroke="currentColor" strokeWidth="2" /></svg>
          </button>
          <input
            ref={input}
            id={inputId}
            type="number"
            inputMode="numeric"
            min={1}
            max={max}
            value={value}
            onChange={(e) => {
              setValue(e.target.value)
              setProblem(undefined)
            }}
            aria-invalid={problem ? true : undefined}
            aria-describedby={problem ? messageId : undefined}
            className={`no-spinner h-11 w-20 rounded-[4px] border-2 bg-paper text-center font-stamp text-lg font-bold tabular-nums ${problem ? 'border-brand' : 'border-ink'}`}
          />
          <button
            type="button"
            aria-label="More tickets"
            disabled={!(tickets < max)}
            onClick={() => change((Number.isInteger(tickets) ? tickets : 0) + 1)}
            className={stepper}
          >
            <svg aria-hidden viewBox="0 0 16 16" className="size-4"><path d="M3 8h10M8 3v10" stroke="currentColor" strokeWidth="2" /></svg>
          </button>
        </div>
        {problem && (
          <p id={messageId} className="mt-1.5 text-sm font-semibold text-brand-dark">
            {problem}
          </p>
        )}
      </div>

      <p className="flex items-baseline justify-between border-t-2 border-dashed border-ink/40 pt-3">
        <span className="font-stamp text-sm tracking-[0.12em]">TOTAL</span>
        <span data-testid="booking-total" className="font-display text-2xl font-extrabold tabular-nums">
          {formatMoney(totalPrice(event.ticket_price, valid ? tickets : 1))}
        </span>
      </p>

      <div className="flex flex-wrap gap-3">
        <Button type="submit" disabled={book.isPending} className="flex-1">
          {book.isPending ? 'Booking…' : 'Confirm booking'}
        </Button>
        {onClose && (
          <Button type="button" variant="quiet" onClick={onClose}>
            Not now
          </Button>
        )}
      </div>
    </form>
  )
}
