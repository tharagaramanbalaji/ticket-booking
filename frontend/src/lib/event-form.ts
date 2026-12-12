import { ApiError } from '../services/api-client'
import type { EventData } from '../services/events'
import { fromZonedTime, toZonedParts } from './zoned-time'

export const EVENT_FIELDS = [
  'event_code',
  'name',
  'description',
  'venue',
  'category',
  'date',
  'time',
  'timezone',
  'ticket_price',
  'total_seats',
] as const
export type EventField = (typeof EVENT_FIELDS)[number]
export type EventValues = Record<EventField, string>
export type EventErrors = Partial<Record<EventField, string>>

/** Timezones offered in the form; an event's own timezone is added if it is not here. */
export const TIMEZONES = [
  'Asia/Kolkata',
  'Asia/Dubai',
  'Asia/Singapore',
  'Europe/London',
  'America/New_York',
]

export const emptyEvent: EventValues = {
  event_code: '',
  name: '',
  description: '',
  venue: '',
  category: '',
  date: '',
  time: '',
  timezone: 'Asia/Kolkata',
  ticket_price: '',
  total_seats: '',
}

export function valuesFromEvent(event: EventData): EventValues {
  const { date, time } = toZonedParts(event.start_at, event.timezone)
  return {
    event_code: event.event_code,
    name: event.name,
    description: event.description ?? '',
    venue: event.venue,
    category: event.category,
    date,
    time,
    timezone: event.timezone,
    ticket_price: event.ticket_price,
    total_seats: String(event.total_seats),
  }
}

/** Problems the server would refuse, caught before sending. */
export function checkEvent(values: EventValues, { scheduleLocked = false } = {}): EventErrors {
  const errors: EventErrors = {}
  const required: [EventField, string][] = [
    ['event_code', 'Enter an event code.'],
    ['name', 'Enter a name.'],
    ['venue', 'Enter a venue.'],
    ['category', 'Enter a category.'],
  ]
  for (const [field, message] of required) if (!values[field].trim()) errors[field] = message
  if (!scheduleLocked) {
    if (!values.date || !values.time) errors.date = 'Choose a date and start time.'
    else if (new Date(fromZonedTime(values.date, values.time, values.timezone)).getTime() <= Date.now())
      errors.date = 'Choose a start in the future.'
  }
  if (!/^\d+(\.\d{1,2})?$/.test(values.ticket_price.trim()))
    errors.ticket_price = 'Enter an amount of 0 or more, with at most 2 decimal places.'
  if (!/^\d+$/.test(values.total_seats.trim())) errors.total_seats = 'Enter a whole number of 0 or more.'
  return errors
}

export function requestFromValues(values: EventValues) {
  const description = values.description.trim()
  return {
    event_code: values.event_code.trim(),
    name: values.name.trim(),
    description: description || null,
    venue: values.venue.trim(),
    category: values.category.trim(),
    start_at: fromZonedTime(values.date, values.time, values.timezone),
    timezone: values.timezone,
    ticket_price: values.ticket_price.trim(),
    total_seats: Number(values.total_seats),
  }
}

const SERVER_FIELD: Record<string, EventField> = {
  EVENT_CODE_ALREADY_EXISTS: 'event_code',
  EVENT_START_NOT_IN_FUTURE: 'date',
  EVENT_SCHEDULE_LOCKED: 'date',
  CAPACITY_BELOW_BOOKED: 'total_seats',
}

/** Put a refusal from the server on the field it is about, when there is one. */
export function fieldErrorsFromServer(error: unknown): EventErrors | null {
  if (!(error instanceof ApiError)) return null
  const field = SERVER_FIELD[error.code]
  if (field) return { [field]: error.message }
  if (error.code === 'VALIDATION_ERROR') {
    const fields = (error.details as { fields?: { field: string; message: string }[] } | null)?.fields ?? []
    const errors: EventErrors = {}
    for (const { field, message } of fields) {
      const name = field.replace(/^body\./, '') as EventField
      const target = name === ('start_at' as EventField) ? 'date' : name
      if (EVENT_FIELDS.includes(target)) errors[target] = message
    }
    return Object.keys(errors).length ? errors : null
  }
  return null
}
