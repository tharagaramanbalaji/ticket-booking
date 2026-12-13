import { useState } from 'react'
import { useParams, useSearchParams } from 'react-router'
import { useAuth } from '../auth/auth-context'
import { BackLink, EventLoader, Notice } from '../events/EventLoader'
import { imageFor } from '../../lib/event-image'
import { formatEventTime, formatMoney } from '../../lib/format'
import { hasStarted, type EventSection } from '../../services/events'
import { BookingPanel } from './BookingPanel'
import { SectionZoneMap } from './SectionZoneMap'

/** Checkout for one event: choose zone on the venue map alongside the sticky checkout summary. */
export function BookingPage() {
  const { eventId = '' } = useParams()
  const [params] = useSearchParams()
  const { user } = useAuth()
  const [pickedSection, setPickedSection] = useState<EventSection>()
  const requestedSectionId = params.get('section')

  return (
    <EventLoader eventId={eventId} title={(event) => `Book ${event.name}`}>
      {(event) => {
        const sections = event.sections ?? []
        const hasSections = sections.length >= 2
        const activeSection = hasSections
          ? sections.find((s) => s.id === pickedSection?.id && s.available_seats > 0) ??
            sections.find((s) => s.id === requestedSectionId && s.available_seats > 0) ??
            sections.find((s) => s.available_seats > 0) ??
            sections[0]
          : undefined
        const unitPrice = activeSection ? activeSection.ticket_price : event.ticket_price
        const canBook = user?.role !== 'admin' && !hasStarted(event) && event.available_seats > 0

        if (hasSections) {
          return (
            <section className="mx-auto max-w-5xl">
              <BackLink to={`/events/${event.id}`}>Back to the event</BackLink>
              <h1 className="mt-4 text-3xl font-bold sm:text-4xl">Book tickets</h1>

              <div className="mt-8 grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_23rem]">
                <div>
                  <div className="mx-auto max-w-md text-center">
                    <h2 className="text-lg font-bold">Choose your zone</h2>
                    <p className="mt-1 mb-5 text-sm text-ink-soft">
                      Select an available zone in front of the stage. Price and seat limits update live.
                    </p>
                  </div>
                  <SectionZoneMap
                    sections={sections}
                    selectedId={activeSection?.id}
                    onSelect={canBook ? setPickedSection : undefined}
                  />
                </div>

                <aside
                  aria-label="Order summary"
                  className="overflow-hidden rounded-xl border border-rule bg-paper lg:sticky lg:top-6"
                >
                  <img
                    src={imageFor(event.category)}
                    alt=""
                    width={640}
                    height={360}
                    className="aspect-video w-full object-cover outline-1 -outline-offset-1 outline-black/10"
                  />
                  <div className="space-y-5 p-6">
                    <div>
                      <p className="text-lg leading-snug font-bold text-balance">{event.name}</p>
                      <p className="mt-1.5 text-sm">{formatEventTime(event.start_at, event.timezone)}</p>
                      <p className="text-sm text-ink-soft">{event.venue}</p>
                    </div>

                    {activeSection && (
                      <div className="space-y-2 border-t border-rule pt-4 text-sm">
                        <div className="flex items-baseline justify-between">
                          <span className="text-ink-soft">Zone</span>
                          <span className="font-bold">{activeSection.name}</span>
                        </div>
                        <div className="flex items-baseline justify-between">
                          <span className="text-ink-soft">Price per ticket</span>
                          <span className="font-semibold tabular-nums">{formatMoney(unitPrice)}</span>
                        </div>
                        <p data-testid="seats-left" className="text-ink-soft tabular-nums">
                          {event.available_seats.toLocaleString('en-IN')} of{' '}
                          {event.total_seats.toLocaleString('en-IN')} total seats left
                        </p>
                      </div>
                    )}

                    <div className="border-t border-rule pt-5">
                      {user?.role === 'admin' ? (
                        <Notice>Admins manage events but cannot book tickets.</Notice>
                      ) : hasStarted(event) ? (
                        <Notice>This event has started, so booking is closed.</Notice>
                      ) : event.available_seats === 0 ? (
                        <Notice>Sold out. Every seat has been booked.</Notice>
                      ) : (
                        <BookingPanel
                          event={event}
                          selectedSection={activeSection}
                          hideZoneMap
                        />
                      )}
                    </div>
                  </div>
                </aside>
              </div>
            </section>
          )
        }

        return (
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
                    <span className="font-semibold tabular-nums">{formatMoney(unitPrice)}</span>
                  </div>
                  <p data-testid="seats-left" className="mt-2 text-sm text-ink-soft tabular-nums">
                    {event.available_seats.toLocaleString('en-IN')} of {event.total_seats.toLocaleString('en-IN')} seats left
                  </p>
                </div>
              </section>
            </div>
          </section>
        )
      }}
    </EventLoader>
  )
}
