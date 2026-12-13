import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { Alert } from '../../components/ui/Alert'
import { Button } from '../../components/ui/Button'
import { buttonStyles } from '../../components/ui/button-styles'
import { formatMoney, totalPrice } from '../../lib/format'
import { bookingReference, useBookTickets, type Booking } from '../../services/bookings'
import type { EventData, EventSection } from '../../services/events'
import { SectionZoneMap } from './SectionZoneMap'

/** Choose zone (when sectioned) and how many tickets, see the total, then confirm. */
export function BookingPanel({
  event,
  selectedSection,
  onSelectSection,
  hideZoneMap = false,
}: {
  event: EventData
  selectedSection?: EventSection
  onSelectSection?: (section: EventSection) => void
  hideZoneMap?: boolean
}) {
  const book = useBookTickets(event.id)
  const inputId = useId()
  const messageId = useId()
  const inputRef = useRef<HTMLInputElement>(null)
  const confirmationRef = useRef<HTMLDivElement>(null)
  const [value, setValue] = useState('1')
  const [problem, setProblem] = useState<string>()
  const [booked, setBooked] = useState<Booking>()

  useEffect(() => {
    if (booked) confirmationRef.current?.focus()
  }, [booked])

  const sections = event.sections ?? []
  const hasSections = sections.length >= 2
  const activeSection = hasSections
    ? selectedSection ?? sections.find((s) => s.available_seats > 0) ?? sections[0]
    : undefined

  const max = activeSection ? activeSection.available_seats : event.available_seats
  const unitPrice = activeSection ? activeSection.ticket_price : event.ticket_price
  const tickets = Number.parseInt(value, 10)
  const valid = max > 0 && Number.isInteger(tickets) && tickets >= 1 && tickets <= max

  function selectZone(section: EventSection) {
    onSelectSection?.(section)
    setProblem(undefined)
    if (section.available_seats > 0 && Number.isInteger(tickets) && tickets > section.available_seats) {
      setValue(String(section.available_seats))
    }
  }

  function change(next: number) {
    setValue(String(Math.min(Math.max(next, 1), Math.max(max, 1))))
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
      inputRef.current?.focus()
      return
    }
    book.mutate(activeSection ? { tickets, section_id: activeSection.id } : tickets, {
      onSuccess: (booking) => {
        setBooked(booking)
        setValue('1')
      },
    })
  }

  if (booked) {
    return (
      <div className="space-y-6">
        <div
          ref={confirmationRef}
          tabIndex={-1}
          role="status"
          className="reveal rounded-xl bg-success-soft p-5 outline-none sm:p-6"
        >
          <p className="flex items-center gap-2 text-lg font-bold text-success">
            <svg aria-hidden viewBox="0 0 20 20" className="size-5 shrink-0">
              <circle cx="10" cy="10" r="8.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
              <path d="m6.5 10.2 2.3 2.3 4.7-4.9" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            Booking confirmed
          </p>
          <p className="mt-1">
            {booked.section_name && <span className="font-semibold">{booked.section_name} · </span>}
            {booked.tickets} {booked.tickets === 1 ? 'ticket' : 'tickets'} for {formatMoney(booked.total_price)}
          </p>
          <p className="mt-5 text-sm text-ink-soft">Booking reference</p>
          <p className="text-2xl font-bold tracking-[0.08em] tabular-nums">{bookingReference(booked)}</p>
          <p className="mt-1 text-sm text-ink-soft">Show this at the venue.</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link to="/bookings" className={buttonStyles()}>
            View my bookings
          </Link>
          <Button
            type="button"
            variant="quiet"
            onClick={() => {
              setBooked(undefined)
              book.reset()
            }}
          >
            Book more tickets
          </Button>
        </div>
      </div>
    )
  }

  const stepper =
    'grid size-11 place-items-center rounded-lg border border-field bg-paper text-ink transition-[border-color,background-color,scale] duration-150 ease-snap hover:border-ink hover:bg-stock enabled:active:scale-[0.97] disabled:cursor-not-allowed disabled:border-rule disabled:text-ink-soft/45 disabled:hover:bg-paper'

  return (
    <form noValidate onSubmit={submit} className="space-y-6">
      {book.isError && <Alert>{book.error.message}</Alert>}

      {hasSections && !hideZoneMap && (
        <div>
          <p className="font-semibold">Choose your zone</p>
          <p className="mb-3 text-sm text-ink-soft">Select a zone in front of the stage.</p>
          <SectionZoneMap sections={sections} selectedId={activeSection?.id} onSelect={selectZone} />
        </div>
      )}

      <div>
        <label htmlFor={inputId} className="block font-semibold">
          Tickets
        </label>
        <p className="text-sm text-ink-soft">
          {activeSection
            ? `Up to ${max.toLocaleString('en-IN')} available in ${activeSection.name}.`
            : `Up to ${max.toLocaleString('en-IN')} available.`}
        </p>
        <div className="mt-3 flex items-center gap-2">
          <button
            type="button"
            aria-label="Fewer tickets"
            disabled={!(tickets > 1)}
            onClick={() => change(tickets - 1)}
            className={stepper}
          >
            <svg aria-hidden viewBox="0 0 16 16" className="size-4"><path d="M3 8h10" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
          </button>
          <input
            ref={inputRef}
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
            className={`no-spinner h-11 w-20 rounded-lg border bg-paper text-center text-lg font-semibold tabular-nums ${problem ? 'border-brand' : 'border-field'}`}
          />
          <button
            type="button"
            aria-label="More tickets"
            disabled={!(tickets < max)}
            onClick={() => change((Number.isInteger(tickets) ? tickets : 0) + 1)}
            className={stepper}
          >
            <svg aria-hidden viewBox="0 0 16 16" className="size-4"><path d="M3 8h10M8 3v10" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
          </button>
        </div>
        {problem && (
          <p id={messageId} className="mt-2 text-sm font-semibold text-brand-dark">
            {problem}
          </p>
        )}
      </div>

      <p className="flex items-baseline justify-between border-t border-rule pt-5">
        <span className="font-semibold">Total</span>
        <span data-testid="booking-total" className="text-2xl font-bold tabular-nums">
          {formatMoney(totalPrice(unitPrice, valid ? tickets : 1))}
        </span>
      </p>

      <Button type="submit" disabled={book.isPending || max === 0} className="w-full py-3">
        {book.isPending ? 'Booking…' : 'Confirm booking'}
      </Button>
    </form>
  )
}
