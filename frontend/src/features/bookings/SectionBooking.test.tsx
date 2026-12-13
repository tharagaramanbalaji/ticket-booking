import { screen, waitFor, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { expect, test } from 'vitest'
import { admin, makeBooking, makeEvent, mockEventSearch, mockMyBookings, page, signIn } from '../../test/fixtures'
import { renderApp } from '../../test/render'
import { server } from '../../test/server'

const STAGE_SECTIONS = [
  { id: 'sec-fanpit', name: 'Fanpit', ticket_price: '2499.00', total_seats: 50, available_seats: 0, sort_order: 0 },
  { id: 'sec-vip', name: 'VIP', ticket_price: '1499.00', total_seats: 150, available_seats: 12, sort_order: 1 },
  { id: 'sec-ga', name: 'GA', ticket_price: '499.00', total_seats: 400, available_seats: 180, sort_order: 2 },
]

test('events with sections show From price and zone summary in the list', async () => {
  signIn()
  const event = makeEvent({
    name: 'Mumbai Arena Live',
    ticket_price: '499.00',
    total_seats: 600,
    available_seats: 192,
    sections: STAGE_SECTIONS,
  })
  mockEventSearch(() => HttpResponse.json(page([event])))
  renderApp('/')

  const card = await screen.findByRole('article', { name: 'Mumbai Arena Live' })
  expect(card).toHaveTextContent('From ₹499')
  expect(card).toHaveTextContent('3 zones')
})

test('booking page shows interactive stage zone map and books the chosen section', async () => {
  signIn()
  let current = makeEvent({
    name: 'Mumbai Arena Live',
    ticket_price: '499.00',
    total_seats: 600,
    available_seats: 192,
    sections: STAGE_SECTIONS,
  })
  const sent: unknown[] = []
  server.use(
    http.get('*/api/events/:id', ({ params }) =>
      params.id === 'search' ? undefined : HttpResponse.json(current),
    ),
    http.post('*/api/events/:id/book', async ({ request }) => {
      const body = (await request.json()) as { tickets: number; section_id?: string }
      sent.push(body)
      current = {
        ...current,
        available_seats: current.available_seats - body.tickets,
        sections: current.sections.map((s) =>
          s.id === body.section_id ? { ...s, available_seats: s.available_seats - body.tickets } : s,
        ),
      }
      return HttpResponse.json(
        makeBooking({
          section_id: body.section_id ?? null,
          section_name: 'GA',
          tickets: body.tickets,
          unit_price_at_booking: '499.00',
          total_price: (499 * body.tickets).toFixed(2),
        }),
        { status: 201 },
      )
    }),
  )

  const { user } = renderApp(`/events/${current.id}/book`)
  const zones = await screen.findByRole('radiogroup', { name: 'Venue zones' })
  expect(within(zones).getByText('Stage')).toBeInTheDocument()

  // Sold-out Fanpit is disabled; first available zone (VIP) is selected by default
  const fanpit = within(zones).getByRole('radio', { name: /Fanpit/i })
  const vip = within(zones).getByRole('radio', { name: /VIP/i })
  const ga = within(zones).getByRole('radio', { name: /GA/i })
  expect(fanpit).toBeDisabled()
  expect(vip).toBeChecked()
  expect(screen.getByTestId('booking-total')).toHaveTextContent('₹1,499')

  // Arrow keys cycle across available zones
  vip.focus()
  await user.keyboard('{ArrowDown}')
  expect(ga).toBeChecked()
  expect(screen.getByTestId('booking-total')).toHaveTextContent('₹499')
  await user.keyboard('{ArrowUp}')
  expect(vip).toBeChecked()

  // Switching zone to GA updates price and total immediately
  await user.click(ga)
  expect(ga).toBeChecked()
  expect(screen.getByTestId('booking-total')).toHaveTextContent('₹499')

  await user.click(screen.getByRole('button', { name: 'More tickets' }))
  expect(screen.getByTestId('booking-total')).toHaveTextContent('₹998')

  await user.click(screen.getByRole('button', { name: 'Confirm booking' }))

  const confirmation = await screen.findByRole('status')
  expect(confirmation).toHaveTextContent('Booking confirmed')
  expect(confirmation).toHaveTextContent('GA')
  expect(confirmation).toHaveTextContent('2 tickets for ₹998')
  expect(sent).toEqual([{ tickets: 2, section_id: 'sec-ga' }])
})

test('my bookings shows the booked section name', async () => {
  signIn()
  mockMyBookings(() =>
    HttpResponse.json(
      page([makeBooking({ section_id: 'sec-vip', section_name: 'VIP', unit_price_at_booking: '1499.00', total_price: '2998.00' })]),
    ),
  )
  renderApp('/bookings')

  const card = await screen.findByRole('article', { name: 'Margazhi Evening Concert' })
  expect(card).toHaveTextContent('VIP · 2 tickets · ₹2,998')
})

test('admin can add seats to a chosen section on the event page', async () => {
  signIn(admin)
  let current = makeEvent({
    name: 'Mumbai Arena Live',
    ticket_price: '499.00',
    total_seats: 600,
    available_seats: 192,
    sections: STAGE_SECTIONS,
  })
  const requests: unknown[] = []
  server.use(
    http.get('*/api/events/:id', ({ params }) =>
      params.id === 'search' ? undefined : HttpResponse.json(current),
    ),
    http.post('*/api/events/:id/add-seats', async ({ request }) => {
      const body = (await request.json()) as { seats: number; section_id?: string }
      requests.push(body)
      current = {
        ...current,
        total_seats: current.total_seats + body.seats,
        available_seats: current.available_seats + body.seats,
      }
      return HttpResponse.json(current)
    }),
  )
  const { user } = renderApp(`/events/${current.id}`)

  const sectionSelect = await screen.findByLabelText('Section')
  await user.selectOptions(sectionSelect, 'sec-vip')
  await user.type(screen.getByLabelText('Seats to add'), '30')
  await user.click(screen.getByRole('button', { name: 'Add seats' }))

  await waitFor(() => expect(requests).toEqual([{ seats: 30, section_id: 'sec-vip' }]))
  expect(screen.getByRole('status')).toHaveTextContent('Added 30 seats.')
  expect(screen.getByRole('region', { name: 'Venue zones' })).toHaveTextContent('Fanpit')
})

test('clicking a zone on the event details page opens booking with that zone selected', async () => {
  signIn()
  const event = makeEvent({
    name: 'Mumbai Arena Live',
    ticket_price: '499.00',
    total_seats: 600,
    available_seats: 192,
    sections: STAGE_SECTIONS,
  })
  server.use(
    http.get('*/api/events/:id', ({ params }) =>
      params.id === 'search' ? undefined : HttpResponse.json(event),
    ),
  )
  const { user, router } = renderApp(`/events/${event.id}`)

  const gaLink = await screen.findByRole('link', { name: /GA.*₹499/i })
  await user.click(gaLink)

  expect(router.state.location.pathname).toBe(`/events/${event.id}/book`)
  expect(router.state.location.search).toBe('?section=sec-ga')
  const zones = await screen.findByRole('radiogroup', { name: 'Venue zones' })
  expect(within(zones).getByRole('radio', { name: /GA/i })).toBeChecked()
  expect(screen.getByTestId('booking-total')).toHaveTextContent('₹499')
})
