import { useId, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { Alert } from '../../components/ui/Alert'
import { Button } from '../../components/ui/Button'
import { buttonStyles } from '../../components/ui/button-styles'
import { SelectField } from '../../components/ui/SelectField'
import { TextField } from '../../components/ui/TextField'
import { useFocusFirstInvalid } from '../../lib/page'
import { useAddSeats, useArchiveEvent } from '../../services/admin-events'
import { hasStarted, type EventData } from '../../services/events'

/** What an admin can do with an event, in place of booking. */
export function AdminPanel({ event }: { event: EventData }) {
  const started = hasStarted(event)
  return (
    <div className="space-y-5">
      <p className="text-sm text-ink-soft">Admins manage events but cannot book tickets.</p>
      {started ? (
        <p className="rounded-lg bg-stock px-4 py-3 text-sm font-semibold">
          This event has started, so it can no longer be changed.
        </p>
      ) : (
        <>
          <Link to={`/admin/events/${event.id}/edit`} className={buttonStyles({ className: 'w-full' })}>
            Edit event
          </Link>
          <AddSeats event={event} />
        </>
      )}
      <Archive event={event} />
    </div>
  )
}

function AddSeats({ event }: { event: EventData }) {
  const sections = event.sections ?? []
  const [sectionId, setSectionId] = useState(sections[0]?.id ?? '')
  const [seats, setSeats] = useState('')
  const [error, setError] = useState<string>()
  const form = useFocusFirstInvalid(error)
  const [added, setAdded] = useState<number | null>(null)
  const add = useAddSeats(event.id)

  const activeSectionId = sections.some((s) => s.id === sectionId) ? sectionId : (sections[0]?.id ?? '')

  function submit(e: FormEvent) {
    e.preventDefault()
    setAdded(null)
    if (!/^\d+$/.test(seats.trim()) || Number(seats) < 1) {
      setError('Enter a whole number of 1 or more.')
      return
    }
    setError(undefined)
    const count = Number(seats)
    add.mutate(sections.length ? { seats: count, section_id: activeSectionId } : count, {
      onSuccess: () => {
        setAdded(count)
        setSeats('')
      },
    })
  }

  return (
    <form ref={form} noValidate onSubmit={submit} className="space-y-3 border-t border-rule pt-5">
      {sections.length > 0 && (
        <SelectField
          label="Section"
          value={activeSectionId}
          onChange={(e) => setSectionId(e.target.value)}
          options={sections.map((s) => ({
            value: s.id,
            label: `${s.name} (${s.available_seats} left)`,
          }))}
        />
      )}
      <TextField
        label="Seats to add"
        placeholder="e.g. 25"
        inputMode="numeric"
        value={seats}
        error={error}
        onChange={(e) => setSeats(e.target.value)}
      />
      {add.isError && <Alert>{add.error.message}</Alert>}
      <Button type="submit" variant="quiet" className="w-full" disabled={add.isPending}>
        {add.isPending ? 'Adding…' : 'Add seats'}
      </Button>
      <p role="status" className="text-sm font-semibold text-success">
        {added !== null && `Added ${added.toLocaleString('en-IN')} ${added === 1 ? 'seat' : 'seats'}.`}
      </p>
    </form>
  )
}

function Archive({ event }: { event: EventData }) {
  const navigate = useNavigate()
  const archive = useArchiveEvent(event.id)
  const [confirming, setConfirming] = useState(false)
  const headingId = useId()

  if (!confirming) {
    return (
      <button
        type="button"
        onClick={() => setConfirming(true)}
        className="text-sm font-semibold text-brand-dark underline underline-offset-4 hover:text-brand"
      >
        Archive event
      </button>
    )
  }
  return (
    <div role="group" aria-labelledby={headingId} className="reveal space-y-3 rounded-lg border border-brand/40 bg-brand-soft p-4">
      <p id={headingId} className="font-semibold">
        Archive {event.name}?
      </p>
      <p className="text-sm">Customers will no longer see it or be able to book it. Existing bookings stay.</p>
      {archive.isError && <Alert>{archive.error.message}</Alert>}
      <div className="flex flex-wrap gap-3">
        <Button
          type="button"
          disabled={archive.isPending}
          onClick={() => archive.mutate(undefined, { onSuccess: () => navigate('/') })}
        >
          {archive.isPending ? 'Archiving…' : 'Archive event'}
        </Button>
        <Button type="button" variant="quiet" autoFocus onClick={() => setConfirming(false)}>
          Keep event
        </Button>
      </div>
    </div>
  )
}
