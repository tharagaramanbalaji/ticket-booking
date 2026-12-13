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

export interface SectionDraft {
  id?: string
  name: string
  ticket_price: string
  total_seats: string
  booked_seats?: number
}

export interface EventValues {
  event_code: string
  name: string
  description: string
  venue: string
  category: string
  date: string
  time: string
  timezone: string
  ticket_price: string
  total_seats: string
  useSections: boolean
  sections: SectionDraft[]
}

export interface SectionErrors {
  name?: string
  ticket_price?: string
  total_seats?: string
}

export type EventErrors = Partial<Record<EventField, string>> & {
  sections?: string
  sectionRows?: SectionErrors[]
}

/** Timezones offered in the form; an event's own timezone is added if it is not here. */
export const TIMEZONES = [
  'Asia/Kolkata',
  'Asia/Dubai',
  'Asia/Singapore',
  'Europe/London',
  'America/New_York',
]

export const STAGE_PRESET: SectionDraft[] = [
  { name: 'Fanpit', ticket_price: '2499', total_seats: '50' },
  { name: 'VIP', ticket_price: '1499', total_seats: '150' },
  { name: 'GA', ticket_price: '499', total_seats: '400' },
]

export const TWO_TIER_PRESET: SectionDraft[] = [
  { name: 'VIP', ticket_price: '1499', total_seats: '100' },
  { name: 'GA', ticket_price: '499', total_seats: '300' },
]

const STAGE_WORDS = new Set([
  'concert',
  'gig',
  'live music',
  'rock',
  'band',
  'music',
  'orchestra',
  'classical',
  'recital',
  'carnatic',
  'jazz',
  'theatre',
  'theater',
  'play',
  'drama',
  'musical',
  'comedy',
  'stand-up',
  'standup',
  'improv',
  'dance',
  'ballet',
])

export function isStageCategory(category: string): boolean {
  return STAGE_WORDS.has(category.trim().toLowerCase())
}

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
  useSections: false,
  sections: TWO_TIER_PRESET.map((s) => ({ ...s })),
}

export function valuesFromEvent(event: EventData): EventValues {
  const { date, time } = toZonedParts(event.start_at, event.timezone)
  const hasSections = Boolean(event.sections && event.sections.length >= 2)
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
    useSections: hasSections,
    sections: hasSections
      ? event.sections!.map((s) => ({
          id: s.id,
          name: s.name,
          ticket_price: s.ticket_price,
          total_seats: String(s.total_seats),
          booked_seats: s.total_seats - s.available_seats,
        }))
      : TWO_TIER_PRESET.map((s) => ({ ...s })),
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

  if (!values.useSections) {
    if (!/^\d+(\.\d{1,2})?$/.test(values.ticket_price.trim()))
      errors.ticket_price = 'Enter an amount of 0 or more, with at most 2 decimal places.'
    if (!/^\d+$/.test(values.total_seats.trim())) errors.total_seats = 'Enter a whole number of 0 or more.'
    return errors
  }

  if (values.sections.length < 2 || values.sections.length > 4) {
    errors.sections = 'Add between 2 and 4 ticket sections.'
  }
  const seen = new Set<string>()
  const rowErrors: SectionErrors[] = values.sections.map((sec) => {
    const row: SectionErrors = {}
    const trimmed = sec.name.trim()
    if (!trimmed) row.name = 'Enter a zone name.'
    else if (seen.has(trimmed.toLowerCase())) row.name = 'Zone names must be unique.'
    else seen.add(trimmed.toLowerCase())

    if (!/^\d+(\.\d{1,2})?$/.test(sec.ticket_price.trim()))
      row.ticket_price = 'Enter an amount of 0 or more.'
    if (!/^\d+$/.test(sec.total_seats.trim())) row.total_seats = 'Enter a whole number of 0 or more.'
    return row
  })
  if (rowErrors.some((r) => r.name || r.ticket_price || r.total_seats)) {
    errors.sectionRows = rowErrors
  }
  return errors
}

export function requestFromValues(values: EventValues) {
  const description = values.description.trim()
  const base = {
    event_code: values.event_code.trim(),
    name: values.name.trim(),
    description: description || null,
    venue: values.venue.trim(),
    category: values.category.trim(),
    start_at: fromZonedTime(values.date, values.time, values.timezone),
    timezone: values.timezone,
  }
  if (values.useSections) {
    return {
      ...base,
      sections: values.sections.map((s) => ({
        ...(s.id ? { id: s.id } : {}),
        name: s.name.trim(),
        ticket_price: s.ticket_price.trim(),
        total_seats: Number(s.total_seats),
      })),
    }
  }
  return {
    ...base,
    ticket_price: values.ticket_price.trim(),
    total_seats: Number(values.total_seats),
  }
}

const SERVER_FIELD: Record<string, EventField> = {
  EVENT_CODE_ALREADY_EXISTS: 'event_code',
  EVENT_START_NOT_IN_FUTURE: 'date',
  EVENT_SCHEDULE_LOCKED: 'date',
  CAPACITY_BELOW_BOOKED: 'total_seats',
  EVENT_SECTIONS_LOCKED: 'sections' as EventField,
  SECTION_HAS_BOOKINGS: 'sections' as EventField,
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
