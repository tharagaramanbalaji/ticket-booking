import { http, HttpResponse } from 'msw'
import { saveSession, type User } from '../services/api-client'
import { server } from './server'

export const customer: User = {
  id: '6f0c2c1e-6c53-4d0b-9a55-0f4f1d1f7a10',
  name: 'Asha Rao',
  email: 'asha@example.com',
  role: 'customer',
  created_at: '2027-01-05T09:30:00Z',
}

export function loginResponse(user: User = customer) {
  return { access_token: 'token-123', token_type: 'bearer', expires_in: 1800, user }
}

/** Start a test already signed in, as after a successful login. */
export function signIn(user: User = customer) {
  saveSession(loginResponse(user))
}

export function apiError(status: number, code: string, message: string, details: unknown = null) {
  return HttpResponse.json({ error: { code, message, details } }, { status })
}

/** Answer logins with the given handler and record what was sent. */
export function mockLogin(respond: () => Response | Promise<Response> = () => HttpResponse.json(loginResponse())) {
  const sent: unknown[] = []
  server.use(
    http.post('*/api/auth/login', async ({ request }) => {
      sent.push(await request.json())
      return respond()
    }),
  )
  return sent
}

import type { EventSection } from '../services/events'

export interface EventData {
  id: string
  event_code: string
  name: string
  description: string | null
  venue: string
  category: string
  start_at: string
  timezone: string
  ticket_price: string
  total_seats: number
  available_seats: number
  sections: EventSection[]
  archived_at: string | null
  created_at: string
  updated_at: string
}

let nextId = 1

/** A future event as the API returns it. */
export function makeEvent(changes: Partial<EventData> = {}): EventData {
  const id = `00000000-0000-4000-8000-${String(nextId++).padStart(12, '0')}`
  return {
    id,
    event_code: 'CHN-01',
    name: 'Margazhi Evening Concert',
    description: 'Carnatic vocal concert with violin and mridangam.',
    venue: 'Mylapore Arts Hall, Chennai',
    category: 'concert',
    start_at: '2099-01-20T13:30:00Z',
    timezone: 'Asia/Kolkata',
    ticket_price: '499.00',
    total_seats: 300,
    available_seats: 142,
    sections: [],
    archived_at: null,
    created_at: '2098-12-01T09:30:00Z',
    updated_at: '2098-12-01T09:30:00Z',
    ...changes,
  }
}

export function page<T>(items: T[], { page = 1, pageSize = 20, total = items.length } = {}) {
  return { items, page, page_size: pageSize, total, total_pages: Math.ceil(total / pageSize) }
}

/** Answer event searches with the given handler and record each query string. */
export function mockEventSearch(
  respond: (params: URLSearchParams) => Response | Promise<Response> = () =>
    HttpResponse.json(page([makeEvent()])),
) {
  const queries: URLSearchParams[] = []
  server.use(
    http.get('*/api/events/search', ({ request }) => {
      const params = new URL(request.url).searchParams
      queries.push(params)
      return respond(params)
    }),
  )
  return queries
}

export const admin: User = {
  id: '6f0c2c1e-6c53-4d0b-9a55-0f4f1d1f7a99',
  name: 'Meera Iyer',
  email: 'meera@example.com',
  role: 'admin',
  created_at: '2027-01-01T09:30:00Z',
}

export interface BookingData {
  id: string
  event: { id: string; name: string; venue: string; start_at: string; timezone: string; archived_at: string | null }
  section_id: string | null
  section_name: string | null
  tickets: number
  unit_price_at_booking: string
  total_price: string
  status: 'confirmed' | 'cancelled'
  booked_at: string
  cancelled_at: string | null
}

let nextBookingId = 1

/** A confirmed booking of a future event, as the API returns it. */
export function makeBooking(changes: Partial<BookingData> = {}): BookingData {
  const id = `ab12cd34-0000-4000-9000-${String(nextBookingId++).padStart(12, '0')}`
  return {
    id,
    event: {
      id: '00000000-0000-4000-8000-000000000999',
      name: 'Margazhi Evening Concert',
      venue: 'Mylapore Arts Hall, Chennai',
      start_at: '2099-01-20T13:30:00Z',
      timezone: 'Asia/Kolkata',
      archived_at: null,
    },
    section_id: null,
    section_name: null,
    tickets: 2,
    unit_price_at_booking: '499.00',
    total_price: '998.00',
    status: 'confirmed',
    booked_at: '2098-12-10T10:00:00Z',
    cancelled_at: null,
    ...changes,
  }
}

/** Answer "my bookings" with the given handler and record each query string. */
export function mockMyBookings(
  respond: (params: URLSearchParams) => Response | Promise<Response> = () =>
    HttpResponse.json(page([makeBooking()])),
) {
  const queries: URLSearchParams[] = []
  server.use(
    http.get('*/api/bookings/me', ({ request }) => {
      const params = new URL(request.url).searchParams
      queries.push(params)
      return respond(params)
    }),
  )
  return queries
}
