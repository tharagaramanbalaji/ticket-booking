import { screen, waitFor, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { expect, test } from 'vitest'
import {
  apiError,
  customer,
  makeEvent,
  mockEventSearch,
  page,
  signIn,
  type EventData,
} from '../../test/fixtures'
import { renderApp } from '../../test/render'
import { server } from '../../test/server'

function bookingFor(event: EventData, tickets: number) {
  return {
    id: 'ab12cd34-0000-4000-8000-000000000001',
    event: {
      id: event.id,
      name: event.name,
      venue: event.venue,
      start_at: event.start_at,
      timezone: event.timezone,
      archived_at: null,
    },
    tickets,
    unit_price_at_booking: event.ticket_price,
    total_price: (Number(event.ticket_price) * tickets).toFixed(2),
    status: 'confirmed',
    booked_at: '2098-12-10T10:00:00Z',
    cancelled_at: null,
  }
}

/** Serve the event, letting each successful booking take its seats. */
function mockEventAndBooking(
  event: EventData,
  respond?: (tickets: number) => Response,
) {
  const sent: unknown[] = []
  let current = event
  server.use(
    // The search has its own handler, and this one must not answer for it.
    http.get('*/api/events/:id', ({ params }) =>
      params.id === 'search' ? undefined : HttpResponse.json(current),
    ),
    http.post('*/api/events/:id/book', async ({ request }) => {
      const body = (await request.json()) as { tickets: number }
      sent.push(body)
      if (respond) return respond(body.tickets)
      current = { ...current, available_seats: current.available_seats - body.tickets }
      return HttpResponse.json(bookingFor(event, body.tickets), { status: 201 })
    }),
  )
  return sent
}

async function openEvent(event: EventData) {
  const rendered = renderApp(`/events/${event.id}`)
  await screen.findByRole('heading', { level: 1, name: event.name })
  return rendered
}

test('the total updates with the number of tickets before booking', async () => {
  signIn()
  const event = makeEvent({ ticket_price: '499.00', available_seats: 142 })
  mockEventAndBooking(event)
  const { user } = await openEvent(event)

  expect(screen.getByLabelText('Tickets')).toHaveValue(1)
  expect(screen.getByTestId('booking-total')).toHaveTextContent('₹499')

  await user.click(screen.getByRole('button', { name: 'More tickets' }))
  await user.click(screen.getByRole('button', { name: 'More tickets' }))

  expect(screen.getByLabelText('Tickets')).toHaveValue(3)
  expect(screen.getByTestId('booking-total')).toHaveTextContent('₹1,497')
})

test('the number of tickets stays between 1 and the seats left', async () => {
  signIn()
  const event = makeEvent({ available_seats: 2 })
  mockEventAndBooking(event)
  const { user } = await openEvent(event)

  expect(screen.getByRole('button', { name: 'Fewer tickets' })).toBeDisabled()
  await user.click(screen.getByRole('button', { name: 'More tickets' }))

  expect(screen.getByLabelText('Tickets')).toHaveValue(2)
  expect(screen.getByRole('button', { name: 'More tickets' })).toBeDisabled()
})

test('a typed number above the seats left is explained', async () => {
  signIn()
  const event = makeEvent({ available_seats: 5 })
  const sent = mockEventAndBooking(event)
  const { user } = await openEvent(event)

  await user.clear(screen.getByLabelText('Tickets'))
  await user.type(screen.getByLabelText('Tickets'), '9')
  await user.click(screen.getByRole('button', { name: 'Confirm booking' }))

  expect(screen.getByLabelText('Tickets')).toHaveAccessibleDescription('Only 5 seats are left.')
  expect(sent).toEqual([])
})

test('booking confirms the tickets and updates the seats left', async () => {
  signIn()
  const event = makeEvent({ ticket_price: '499.00', total_seats: 300, available_seats: 142 })
  const sent = mockEventAndBooking(event)
  const { user } = await openEvent(event)

  await user.click(screen.getByRole('button', { name: 'More tickets' }))
  await user.click(screen.getByRole('button', { name: 'Confirm booking' }))

  const confirmation = await screen.findByRole('status')
  expect(confirmation).toHaveTextContent('Booked: 2 tickets for ₹998.')
  expect(confirmation).toHaveTextContent('AB12CD34')
  expect(sent).toEqual([{ tickets: 2 }])
  await waitFor(() => expect(screen.getByTestId('seats-left')).toHaveTextContent('140 of 300 seats left'))
})

test('a booking refused for lack of seats explains why and shows the new count', async () => {
  signIn()
  const event = makeEvent({ total_seats: 300, available_seats: 3 })
  let refused = false
  server.use(
    http.get('*/api/events/:id', () =>
      HttpResponse.json(refused ? { ...event, available_seats: 1 } : event),
    ),
    http.post('*/api/events/:id/book', () => {
      refused = true
      return apiError(409, 'INSUFFICIENT_SEATS', 'Only 1 seat is available.', { requested: 3, available: 1 })
    }),
  )
  const { user } = await openEvent(event)

  await user.clear(screen.getByLabelText('Tickets'))
  await user.type(screen.getByLabelText('Tickets'), '3')
  await user.click(screen.getByRole('button', { name: 'Confirm booking' }))

  expect(await screen.findByRole('alert')).toHaveTextContent('Only 1 seat is available.')
  await waitFor(() => expect(screen.getByTestId('seats-left')).toHaveTextContent('1 of 300 seats left'))
})

test('a booking refused because the event started explains why', async () => {
  signIn()
  const event = makeEvent()
  mockEventAndBooking(event, () =>
    apiError(409, 'EVENT_ALREADY_STARTED', 'This event has already started.'),
  )
  const { user } = await openEvent(event)

  await user.click(screen.getByRole('button', { name: 'Confirm booking' }))

  expect(await screen.findByRole('alert')).toHaveTextContent('This event has already started.')
})

test('sold-out events offer no booking', async () => {
  signIn()
  const event = makeEvent({ available_seats: 0 })
  mockEventAndBooking(event)
  await openEvent(event)

  expect(screen.getByText('Sold out. Every seat has been booked.')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Confirm booking' })).not.toBeInTheDocument()
})

test('admins are told they cannot book', async () => {
  signIn({ ...customer, role: 'admin', name: 'Event Admin' })
  const event = makeEvent()
  mockEventAndBooking(event)
  await openEvent(event)

  expect(screen.getByText('Admins manage events but cannot book tickets.')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Confirm booking' })).not.toBeInTheDocument()
})

test('the Book button on the events list opens the choice right on the ticket', async () => {
  signIn()
  const event = makeEvent({ ticket_price: '250.00', available_seats: 10 })
  mockEventSearch(() => HttpResponse.json(page([event])))
  const sent = mockEventAndBooking(event)
  const { user, router } = renderApp('/')

  const stub = await screen.findByRole('article', { name: event.name })
  await user.click(within(stub).getByRole('button', { name: 'Book' }))
  await user.click(within(stub).getByRole('button', { name: 'More tickets' }))

  expect(within(stub).getByTestId('booking-total')).toHaveTextContent('₹500')
  await user.click(within(stub).getByRole('button', { name: 'Confirm booking' }))

  expect(await within(stub).findByRole('status')).toHaveTextContent('Booked: 2 tickets for ₹500.')
  expect(sent).toEqual([{ tickets: 2 }])
  expect(router.state.location.pathname).toBe('/')
})

test('the choice on a ticket can be closed without booking', async () => {
  signIn()
  const event = makeEvent()
  mockEventSearch(() => HttpResponse.json(page([event])))
  const sent = mockEventAndBooking(event)
  const { user } = renderApp('/')

  const stub = await screen.findByRole('article', { name: event.name })
  await user.click(within(stub).getByRole('button', { name: 'Book' }))
  await user.click(within(stub).getByRole('button', { name: 'Not now' }))

  expect(within(stub).queryByLabelText('Tickets')).not.toBeInTheDocument()
  expect(within(stub).getByRole('button', { name: 'Book' })).toHaveFocus()
  expect(sent).toEqual([])
})
