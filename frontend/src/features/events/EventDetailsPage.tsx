import { Link, useParams } from 'react-router'
import { buttonStyles } from '../../components/ui/button-styles'
import { AdminPanel } from '../admin/AdminPanel'
import { useAuth } from '../auth/auth-context'
import { imageFor } from '../../lib/event-image'
import { formatEventTime, formatMoney } from '../../lib/format'
import { hasStarted } from '../../services/events'
import { BackLink, EventLoader, Notice } from './EventLoader'

export function EventDetailsPage() {
  const { eventId = '' } = useParams()
  const { user } = useAuth()

  return (
    <EventLoader eventId={eventId} title={(event) => event.name}>
      {(data) => {
        const started = hasStarted(data)
        const low = data.available_seats > 0 && data.available_seats <= 10
        return (
          <section>
            <BackLink to="/">All events</BackLink>
            <img
              src={imageFor(data.category)}
              alt=""
              width={1200}
              height={514}
              className="mt-4 aspect-video w-full rounded-2xl object-cover outline-1 -outline-offset-1 outline-black/10 sm:aspect-[21/9]"
            />

            <div className="mt-8 grid gap-10 lg:grid-cols-[minmax(0,1fr)_22rem]">
              <div>
                <p>
                  <span className="rounded-full bg-paper px-3 py-1 text-xs font-semibold text-ink-soft capitalize ring-1 ring-rule">
                    {data.category}
                  </span>
                </p>
                <h1 className="mt-4 text-3xl leading-tight font-bold text-balance sm:text-4xl">{data.name}</h1>
                <dl className="mt-6 space-y-4">
                  <Fact label="Date and time" icon={CALENDAR}>
                    {formatEventTime(data.start_at, data.timezone)}
                  </Fact>
                  <Fact label="Venue" icon={PIN}>
                    {data.venue}
                  </Fact>
                </dl>
                {data.description && (
                  <>
                    <h2 className="mt-10 text-xl font-bold">About this event</h2>
                    <p className="mt-3 max-w-prose leading-relaxed text-pretty text-ink-soft">{data.description}</p>
                  </>
                )}
              </div>

              <aside
                aria-label="Tickets"
                className="self-start overscroll-contain rounded-xl border border-rule bg-paper p-6 lg:sticky lg:top-6 lg:max-h-[calc(100dvh-3rem)] lg:overflow-y-auto"
              >
                <p className="text-2xl font-bold tabular-nums">
                  {formatMoney(data.ticket_price)}
                  {data.ticket_price !== '0.00' && <span className="text-base font-normal text-ink-soft"> per ticket</span>}
                </p>
                <p
                  data-testid="seats-left"
                  className={`mt-1 text-sm tabular-nums ${low || data.available_seats === 0 ? 'font-semibold text-brand-dark' : 'text-ink-soft'}`}
                >
                  {data.available_seats.toLocaleString('en-IN')} of {data.total_seats.toLocaleString('en-IN')} seats left
                </p>
                <div className="mt-5">
                  {user?.role === 'admin' ? (
                    <AdminPanel event={data} />
                  ) : started ? (
                    <Notice>This event has started, so booking is closed.</Notice>
                  ) : data.available_seats === 0 ? (
                    <Notice>Sold out. Every seat has been booked.</Notice>
                  ) : (
                    <Link to={`/events/${data.id}/book`} className={buttonStyles({ className: 'w-full py-3' })}>
                      Book tickets
                    </Link>
                  )}
                </div>
              </aside>
            </div>
          </section>
        )
      }}
    </EventLoader>
  )
}

const CALENDAR = 'M3 6.5h14M6.5 2.5v3M13.5 2.5v3M4.5 4h11a1.5 1.5 0 0 1 1.5 1.5v10a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 3 15.5v-10A1.5 1.5 0 0 1 4.5 4Z'
const PIN = 'M10 17.5s5.5-4.9 5.5-9.5a5.5 5.5 0 0 0-11 0c0 4.6 5.5 9.5 5.5 9.5Zm0-7.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z'

function Fact({ label, icon, children }: { label: string; icon: string; children: string }) {
  return (
    <div className="flex gap-3">
      <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-paper ring-1 ring-rule">
        <svg aria-hidden viewBox="0 0 20 20" className="size-5 text-ink-soft">
          <path d={icon} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
      <div className="min-w-0 break-words">
        <dt className="text-sm text-ink-soft">{label}</dt>
        <dd className="font-semibold">{children}</dd>
      </div>
    </div>
  )
}
