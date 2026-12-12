import { Link, useNavigate, useParams } from 'react-router'
import { Alert } from '../../components/ui/Alert'
import { requestFromValues, valuesFromEvent } from '../../lib/event-form'
import { usePageTitle } from '../../lib/page'
import { useUpdateEvent } from '../../services/admin-events'
import { hasStarted, useEvent } from '../../services/events'
import { EventForm } from './EventForm'

export function EditEventPage() {
  const { eventId = '' } = useParams()
  const navigate = useNavigate()
  const event = useEvent(eventId)
  const update = useUpdateEvent(eventId)
  usePageTitle(event.data ? `Edit ${event.data.name}` : 'Edit event')

  return (
    <section className="max-w-3xl">
      <Link to={`/events/${eventId}`} className="font-semibold text-ink-soft underline underline-offset-4 hover:text-ink">
        Back to the event
      </Link>
      <h1 className="mt-5 font-display text-4xl font-extrabold">Edit event</h1>
      <div className="mt-8">
        {event.isPending ? (
          <p role="status">Loading event…</p>
        ) : event.isError ? (
          <Alert>{event.error.message}</Alert>
        ) : hasStarted(event.data) ? (
          <p className="rounded-[4px] border-2 border-ink bg-stock/70 px-4 py-3 font-semibold">
            This event has started, so it can no longer be changed.
          </p>
        ) : (
          <div className="rounded-md border-2 border-ink bg-paper p-5 sm:p-8">
            <EventForm
              initial={valuesFromEvent(event.data)}
              submitLabel="Save changes"
              busyLabel="Saving…"
              scheduleLocked={event.data.available_seats < event.data.total_seats}
              onSubmit={async (values) => {
                await update.mutateAsync(requestFromValues(values))
                navigate(`/events/${eventId}`)
              }}
            />
          </div>
        )}
      </div>
    </section>
  )
}
