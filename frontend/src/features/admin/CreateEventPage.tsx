import { useNavigate } from 'react-router'
import { BackLink } from '../events/EventLoader'
import { emptyEvent, requestFromValues } from '../../lib/event-form'
import { usePageTitle } from '../../lib/page'
import { useCreateEvent } from '../../services/admin-events'
import { EventForm } from './EventForm'

export function CreateEventPage() {
  const navigate = useNavigate()
  const create = useCreateEvent()
  usePageTitle('New event')
  return (
    <section className="max-w-3xl">
      <BackLink to="/">All events</BackLink>
      <h1 className="mt-4 text-3xl font-bold sm:text-4xl">New event</h1>
      <p className="mt-1 text-ink-soft">It goes on sale as soon as it is created.</p>
      <div className="mt-8 rounded-xl border border-rule bg-paper p-5 sm:p-8">
        <EventForm
          initial={emptyEvent}
          submitLabel="Create event"
          busyLabel="Creating…"
          onSubmit={async (values) => {
            const event = await create.mutateAsync(requestFromValues(values))
            navigate(`/events/${event.id}`)
          }}
        />
      </div>
    </section>
  )
}
