import { useState, type FormEvent } from 'react'
import { Alert } from '../../components/ui/Alert'
import { Button } from '../../components/ui/Button'
import { SelectField } from '../../components/ui/SelectField'
import { TextArea } from '../../components/ui/TextArea'
import { TextField } from '../../components/ui/TextField'
import {
  checkEvent,
  fieldErrorsFromServer,
  TIMEZONES,
  type EventErrors,
  type EventField,
  type EventValues,
} from '../../lib/event-form'
import { useFocusFirstInvalid } from '../../lib/page'

interface EventFormProps {
  initial: EventValues
  submitLabel: string
  busyLabel: string
  /** Set once tickets are booked: the date, time and timezone can then no longer change. */
  scheduleLocked?: boolean
  onSubmit: (values: EventValues) => Promise<unknown>
}

/** Every field of an event, shared by the new-event and edit pages. */
export function EventForm({ initial, submitLabel, busyLabel, scheduleLocked = false, onSubmit }: EventFormProps) {
  const [values, setValues] = useState(initial)
  const [errors, setErrors] = useState<EventErrors>({})
  const [problem, setProblem] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const form = useFocusFirstInvalid(errors)

  const field = (name: EventField) => ({
    value: values[name],
    error: errors[name],
    onChange: (e: { target: { value: string } }) => setValues({ ...values, [name]: e.target.value }),
  })

  async function submit(event: FormEvent) {
    event.preventDefault()
    const found = checkEvent(values, { scheduleLocked })
    setErrors(found)
    setProblem(null)
    if (Object.keys(found).length) return
    setBusy(true)
    try {
      await onSubmit(values)
    } catch (error) {
      const onFields = fieldErrorsFromServer(error)
      if (onFields) setErrors(onFields)
      else setProblem(error instanceof Error ? error.message : 'The event was not saved. Check your connection and try again.')
    } finally {
      setBusy(false)
    }
  }

  const timezones = TIMEZONES.includes(values.timezone) ? TIMEZONES : [values.timezone, ...TIMEZONES]

  return (
    <form ref={form} noValidate onSubmit={submit} className="space-y-8">
      {problem && <Alert>{problem}</Alert>}

      <fieldset className="grid gap-5 sm:grid-cols-[12rem_1fr]">
        <legend className="mb-4 font-stamp text-sm tracking-[0.12em]">THE EVENT</legend>
        <TextField label="Event code" autoCapitalize="characters" {...field('event_code')} />
        <TextField label="Name" {...field('name')} />
        <TextArea label="Description (optional)" className="sm:col-span-2" {...field('description')} />
        <TextField label="Category" placeholder="concert, talk…" {...field('category')} />
        <TextField label="Venue" placeholder="Hall, city" {...field('venue')} />
      </fieldset>

      <fieldset className="grid gap-5 border-t-2 border-dashed border-ink/55 pt-6 sm:grid-cols-3">
        <legend className="sr-only">When</legend>
        <p aria-hidden className="font-stamp text-sm tracking-[0.12em] sm:col-span-3">WHEN</p>
        <TextField
          label="Date"
          type="date"
          disabled={scheduleLocked}
          hint={scheduleLocked ? 'Tickets are booked, so the date, time and timezone are fixed.' : undefined}
          {...field('date')}
        />
        <TextField label="Start time" type="time" disabled={scheduleLocked} {...field('time')} />
        <SelectField
          label="Timezone"
          options={timezones}
          disabled={scheduleLocked}
          value={values.timezone}
          onChange={(e) => setValues({ ...values, timezone: e.target.value })}
        />
      </fieldset>

      <fieldset className="grid gap-5 border-t-2 border-dashed border-ink/55 pt-6 sm:grid-cols-3">
        <legend className="sr-only">Tickets</legend>
        <p aria-hidden className="font-stamp text-sm tracking-[0.12em] sm:col-span-3">TICKETS</p>
        <TextField label="Ticket price (₹)" inputMode="decimal" hint="0 makes the event free." {...field('ticket_price')} />
        <TextField label="Total seats" inputMode="numeric" {...field('total_seats')} />
      </fieldset>

      <Button type="submit" disabled={busy}>
        {busy ? busyLabel : submitLabel}
      </Button>
    </form>
  )
}
