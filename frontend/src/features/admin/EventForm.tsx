import { useState, type FormEvent } from 'react'
import { Alert } from '../../components/ui/Alert'
import { Button } from '../../components/ui/Button'
import { buttonStyles } from '../../components/ui/button-styles'
import { SelectField } from '../../components/ui/SelectField'
import { TextArea } from '../../components/ui/TextArea'
import { TextField } from '../../components/ui/TextField'
import {
  checkEvent,
  fieldErrorsFromServer,
  isStageCategory,
  STAGE_PRESET,
  TIMEZONES,
  TWO_TIER_PRESET,
  type EventErrors,
  type EventField,
  type EventValues,
  type SectionDraft,
} from '../../lib/event-form'
import { useFocusFirstInvalid } from '../../lib/page'

interface EventFormProps {
  initial: EventValues
  submitLabel: string
  busyLabel: string
  /** Set once tickets are booked: the date, time, timezone and pricing mode can no longer change. */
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

  function updateSection(idx: number, patch: Partial<SectionDraft>) {
    setValues({
      ...values,
      sections: values.sections.map((s, i) => (i === idx ? { ...s, ...patch } : s)),
    })
  }

  function applyPreset(preset: SectionDraft[]) {
    setValues({
      ...values,
      useSections: true,
      sections: preset.map((s) => ({ ...s })),
    })
    setErrors({})
  }

  function addSectionRow() {
    if (values.sections.length >= 4) return
    setValues({
      ...values,
      sections: [...values.sections, { name: '', ticket_price: '', total_seats: '' }],
    })
  }

  function removeSectionRow(idx: number) {
    if (values.sections.length <= 2) return
    setValues({
      ...values,
      sections: values.sections.filter((_, i) => i !== idx),
    })
  }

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
  const stageSuggested = isStageCategory(values.category)

  return (
    <form ref={form} noValidate onSubmit={submit} className="space-y-8">
      {problem && <Alert>{problem}</Alert>}

      <fieldset className="grid gap-5 sm:grid-cols-[12rem_1fr]">
        <legend className="mb-4 text-lg font-bold">The event</legend>
        <TextField label="Event code" autoCapitalize="characters" {...field('event_code')} />
        <TextField label="Name" {...field('name')} />
        <TextArea label="Description (optional)" className="sm:col-span-2" {...field('description')} />
        <TextField label="Category" placeholder="concert, talk…" {...field('category')} />
        <TextField label="Venue" placeholder="Hall, city" {...field('venue')} />
      </fieldset>

      <fieldset className="grid gap-5 border-t border-rule pt-6 sm:grid-cols-3">
        <legend className="sr-only">When</legend>
        <p aria-hidden className="text-lg font-bold sm:col-span-3">When</p>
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

      <fieldset className="space-y-5 border-t border-rule pt-6">
        <legend className="sr-only">Tickets</legend>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p aria-hidden className="text-lg font-bold">Tickets</p>
            {stageSuggested && !values.useSections && !scheduleLocked && (
              <p className="text-sm text-ink-soft">
                Concerts and live shows often use stage zones (Fanpit, VIP, GA).
              </p>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={scheduleLocked}
              onClick={() => setValues({ ...values, useSections: false })}
              className={buttonStyles({
                variant: !values.useSections ? 'primary' : 'quiet',
                size: 'sm',
              })}
            >
              Single price
            </button>
            <button
              type="button"
              disabled={scheduleLocked}
              onClick={() => setValues({ ...values, useSections: true })}
              className={buttonStyles({
                variant: values.useSections ? 'primary' : 'quiet',
                size: 'sm',
              })}
            >
              Ticket sections
            </button>
          </div>
        </div>

        {!scheduleLocked && (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => applyPreset(STAGE_PRESET)}
              className={buttonStyles({ variant: 'quiet', size: 'sm' })}
            >
              Use Stage preset (Fanpit / VIP / GA)
            </button>
            <button
              type="button"
              onClick={() => applyPreset(TWO_TIER_PRESET)}
              className={buttonStyles({ variant: 'quiet', size: 'sm' })}
            >
              Use 2-tier preset (VIP / GA)
            </button>
          </div>
        )}

        {errors.sections && <Alert>{errors.sections}</Alert>}

        {!values.useSections ? (
          <div className="grid gap-5 sm:grid-cols-3">
            <TextField label="Ticket price (₹)" inputMode="decimal" hint="0 makes the event free." {...field('ticket_price')} />
            <TextField label="Total seats" inputMode="numeric" {...field('total_seats')} />
          </div>
        ) : (
          <div className="space-y-4">
            <p className="text-sm text-ink-soft">
              Order zones from stage front to back (2 to 4 zones).
            </p>
            {values.sections.map((sec, idx) => {
              const rowErr = errors.sectionRows?.[idx]
              const hasBookings = Boolean(sec.booked_seats && sec.booked_seats > 0)
              return (
                <div
                  key={sec.id ?? idx}
                  className="grid items-start gap-4 rounded-xl border border-rule bg-stock/40 p-4 sm:grid-cols-[1.3fr_1fr_1fr_auto]"
                >
                  <TextField
                    label={`Zone ${idx + 1} name`}
                    placeholder="e.g. Fanpit, VIP, GA"
                    value={sec.name}
                    error={rowErr?.name}
                    onChange={(e) => updateSection(idx, { name: e.target.value })}
                  />
                  <TextField
                    label={`Zone ${idx + 1} price (₹)`}
                    inputMode="decimal"
                    value={sec.ticket_price}
                    error={rowErr?.ticket_price}
                    onChange={(e) => updateSection(idx, { ticket_price: e.target.value })}
                  />
                  <TextField
                    label={`Zone ${idx + 1} seats`}
                    inputMode="numeric"
                    value={sec.total_seats}
                    error={rowErr?.total_seats}
                    onChange={(e) => updateSection(idx, { total_seats: e.target.value })}
                  />
                  {values.sections.length > 2 && (
                    <button
                      type="button"
                      disabled={hasBookings}
                      onClick={() => removeSectionRow(idx)}
                      className={buttonStyles({ variant: 'quiet', size: 'sm', className: 'sm:mt-[1.875rem]' })}
                    >
                      Remove
                    </button>
                  )}
                </div>
              )
            })}
            {values.sections.length < 4 && (
              <button
                type="button"
                onClick={addSectionRow}
                className={buttonStyles({ variant: 'quiet', size: 'sm' })}
              >
                Add zone
              </button>
            )}
          </div>
        )}
      </fieldset>

      <Button type="submit" disabled={busy}>
        {busy ? busyLabel : submitLabel}
      </Button>
    </form>
  )
}
