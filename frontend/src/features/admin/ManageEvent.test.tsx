import { screen, waitFor, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { expect, test } from 'vitest'
import { admin, apiError, makeEvent, mockEventSearch, signIn, type EventData } from '../../test/fixtures'
import { renderApp } from '../../test/render'
import { server } from '../../test/server'

/** Serve one event and let the admin endpoints change it, recording each request. */
function mockManagedEvent(event: EventData, respond: { update?: () => Response } = {}) {
  let current = event
  const requests: { method: string; path: string; body: unknown }[] = []
  server.use(
    http.get('*/api/events/:id', ({ params }) => (params.id === 'search' ? undefined : HttpResponse.json(current))),
    http.put('*/api/events/:id', async ({ request }) => {
      const body = (await request.json()) as Partial<EventData>
      requests.push({ method: 'PUT', path: new URL(request.url).pathname, body })
      if (respond.update) return respond.update()
      current = { ...current, ...body, available_seats: current.available_seats }
      return HttpResponse.json(current)
    }),
    http.post('*/api/events/:id/add-seats', async ({ request }) => {
      const body = (await request.json()) as { seats: number }
      requests.push({ method: 'POST', path: new URL(request.url).pathname, body })
      current = { ...current, total_seats: current.total_seats + body.seats, available_seats: current.available_seats + body.seats }
      return HttpResponse.json(current)
    }),
    http.delete('*/api/events/:id', ({ request }) => {
      requests.push({ method: 'DELETE', path: new URL(request.url).pathname, body: null })
      return new HttpResponse(null, { status: 204 })
    }),
  )
  return requests
}

test('admins manage an event from its page; customers book instead', async () => {
  const event = makeEvent()
  signIn(admin)
  mockManagedEvent(event)
  renderApp(`/events/${event.id}`)

  expect(await screen.findByRole('link', { name: 'Edit event' })).toHaveAttribute('href', `/admin/events/${event.id}/edit`)
  expect(screen.getByRole('button', { name: 'Add seats' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Archive event' })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Confirm booking' })).not.toBeInTheDocument()

  signIn()
  renderApp(`/events/${event.id}`)
  await screen.findByRole('button', { name: 'Confirm booking' })
  expect(screen.getAllByRole('link', { name: 'Edit event' })).toHaveLength(1)
})

test('the edit form starts filled in and saves every field', async () => {
  const event = makeEvent({ available_seats: 300, total_seats: 300 })
  signIn(admin)
  const requests = mockManagedEvent(event)
  const { user, router } = renderApp(`/admin/events/${event.id}/edit`)

  const name = await screen.findByLabelText('Name')
  expect(name).toHaveValue('Margazhi Evening Concert')
  expect(screen.getByLabelText('Date')).toHaveValue('2099-01-20')
  expect(screen.getByLabelText('Start time')).toHaveValue('19:00')
  await user.clear(name)
  await user.type(name, 'Margazhi Night')
  await user.click(screen.getByRole('button', { name: 'Save changes' }))

  expect(await screen.findByRole('heading', { name: 'Margazhi Night' })).toBeInTheDocument()
  expect(router.state.location.pathname).toBe(`/events/${event.id}`)
  expect(requests).toEqual([
    {
      method: 'PUT',
      path: `/api/events/${event.id}`,
      body: {
        event_code: 'CHN-01',
        name: 'Margazhi Night',
        description: 'Carnatic vocal concert with violin and mridangam.',
        venue: 'Mylapore Arts Hall, Chennai',
        category: 'concert',
        start_at: '2099-01-20T13:30:00.000Z',
        timezone: 'Asia/Kolkata',
        ticket_price: '499.00',
        total_seats: 300,
      },
    },
  ])
})

test('once tickets are booked the schedule is fixed', async () => {
  const event = makeEvent({ total_seats: 300, available_seats: 142 })
  signIn(admin)
  mockManagedEvent(event)
  renderApp(`/admin/events/${event.id}/edit`)

  expect(await screen.findByLabelText('Date')).toBeDisabled()
  expect(screen.getByLabelText('Start time')).toBeDisabled()
  expect(screen.getByLabelText('Timezone')).toBeDisabled()
  expect(screen.getByLabelText('Date')).toHaveAccessibleDescription(
    'Tickets are booked, so the date, time and timezone are fixed.',
  )
})

test('seats below those booked are refused on the seats field', async () => {
  const event = makeEvent()
  signIn(admin)
  mockManagedEvent(event, {
    update: () => apiError(409, 'CAPACITY_BELOW_BOOKED', 'Total seats cannot be lower than the 158 already booked.'),
  })
  const { user } = renderApp(`/admin/events/${event.id}/edit`)

  const seats = await screen.findByLabelText('Total seats')
  await user.clear(seats)
  await user.type(seats, '100')
  await user.click(screen.getByRole('button', { name: 'Save changes' }))

  await waitFor(() =>
    expect(screen.getByLabelText('Total seats')).toHaveAccessibleDescription(
      'Total seats cannot be lower than the 158 already booked.',
    ),
  )
})

test('admins add seats and see the new count', async () => {
  const event = makeEvent({ total_seats: 300, available_seats: 142 })
  signIn(admin)
  const requests = mockManagedEvent(event)
  const { user } = renderApp(`/events/${event.id}`)

  await user.type(await screen.findByLabelText('Seats to add'), '50')
  await user.click(screen.getByRole('button', { name: 'Add seats' }))

  await waitFor(() => expect(screen.getByTestId('seats-left')).toHaveTextContent('192 of 350 seats left'))
  expect(requests).toEqual([{ method: 'POST', path: `/api/events/${event.id}/add-seats`, body: { seats: 50 } }])
  expect(screen.getByRole('status')).toHaveTextContent('Added 50 seats.')
})

test('adding no seats is explained without sending', async () => {
  const event = makeEvent()
  signIn(admin)
  const requests = mockManagedEvent(event)
  const { user } = renderApp(`/events/${event.id}`)

  await user.type(await screen.findByLabelText('Seats to add'), '0')
  await user.click(screen.getByRole('button', { name: 'Add seats' }))

  expect(screen.getByLabelText('Seats to add')).toHaveAccessibleDescription('Enter a whole number of 1 or more.')
  expect(requests).toEqual([])
})

test('archiving asks first, then returns to the events', async () => {
  const event = makeEvent()
  signIn(admin)
  mockEventSearch()
  const requests = mockManagedEvent(event)
  const { user, router } = renderApp(`/events/${event.id}`)

  await user.click(await screen.findByRole('button', { name: 'Archive event' }))
  const confirm = screen.getByRole('group', { name: 'Archive Margazhi Evening Concert?' })
  expect(confirm).toHaveTextContent('Customers will no longer see it or be able to book it.')
  await user.click(within(confirm).getByRole('button', { name: 'Archive event' }))

  await waitFor(() => expect(router.state.location.pathname).toBe('/'))
  expect(requests).toEqual([{ method: 'DELETE', path: `/api/events/${event.id}`, body: null }])
})

test('a started event can no longer be changed', async () => {
  const event = makeEvent({ start_at: '2020-01-20T13:30:00Z' })
  signIn(admin)
  mockManagedEvent(event)
  renderApp(`/events/${event.id}`)

  expect(await screen.findByText('This event has started, so it can no longer be changed.')).toBeInTheDocument()
  expect(screen.queryByRole('link', { name: 'Edit event' })).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Add seats' })).not.toBeInTheDocument()
})
