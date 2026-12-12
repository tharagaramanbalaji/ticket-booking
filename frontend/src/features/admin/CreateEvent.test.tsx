import { screen } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { expect, test, vi } from 'vitest'
import { admin, apiError, makeEvent, mockEventSearch, signIn } from '../../test/fixtures'
import { renderApp } from '../../test/render'

// Typing into all ten fields can pass the default 5 seconds when the whole suite runs at once.
vi.setConfig({ testTimeout: 15_000 })
import { server } from '../../test/server'

/** Answer event creation with the given handler and record what was sent. */
function mockCreate(respond: (body: Record<string, unknown>) => Response = (body) =>
  HttpResponse.json(makeEvent({ ...(body as object), id: 'new-event-id' }), { status: 201 })) {
  const sent: Record<string, unknown>[] = []
  server.use(
    http.post('*/api/events', async ({ request }) => {
      const body = (await request.json()) as Record<string, unknown>
      sent.push(body)
      return respond(body)
    }),
    http.get('*/api/events/:id', ({ params }) =>
      params.id === 'search' ? undefined : HttpResponse.json(makeEvent({ id: String(params.id), name: 'Jazz by the Bay' })),
    ),
  )
  return sent
}

async function fillEvent(user: ReturnType<typeof renderApp>['user']) {
  await user.type(screen.getByLabelText('Event code'), 'jazz-01')
  await user.type(screen.getByLabelText('Name'), 'Jazz by the Bay')
  await user.type(screen.getByLabelText('Description (optional)'), 'Standards on the waterfront.')
  await user.type(screen.getByLabelText('Venue'), 'Bandra Amphitheatre, Mumbai')
  await user.type(screen.getByLabelText('Category'), 'concert')
  await user.type(screen.getByLabelText('Date'), '2099-01-20')
  await user.type(screen.getByLabelText('Start time'), '19:00')
  await user.selectOptions(screen.getByLabelText('Timezone'), 'Asia/Kolkata')
  await user.type(screen.getByLabelText('Ticket price (₹)'), '1200')
  await user.type(screen.getByLabelText('Total seats'), '400')
}

test('admins start a new event from the events page', async () => {
  signIn(admin)
  mockEventSearch()
  const { user, router } = renderApp('/')

  await user.click(await screen.findByRole('link', { name: 'New event' }))

  expect(router.state.location.pathname).toBe('/admin/events/new')
  expect(screen.getByRole('heading', { name: 'New event' })).toBeInTheDocument()
})

test('customers neither see nor reach the event form', async () => {
  signIn()
  mockEventSearch()
  renderApp('/')
  await screen.findByRole('article', { name: 'Margazhi Evening Concert' })
  expect(screen.queryByRole('link', { name: 'New event' })).not.toBeInTheDocument()

  signIn()
  renderApp('/admin/events/new')
  expect(screen.getAllByRole('heading', { name: 'Page not found' }).length).toBeGreaterThan(0)
})

test('a new event is created with its start in its own timezone', async () => {
  signIn(admin)
  const sent = mockCreate()
  const { user, router } = renderApp('/admin/events/new')

  await fillEvent(user)
  await user.click(screen.getByRole('button', { name: 'Create event' }))

  expect(await screen.findByRole('heading', { name: 'Jazz by the Bay' })).toBeInTheDocument()
  expect(router.state.location.pathname).toBe('/events/new-event-id')
  expect(sent).toEqual([
    {
      event_code: 'jazz-01',
      name: 'Jazz by the Bay',
      description: 'Standards on the waterfront.',
      venue: 'Bandra Amphitheatre, Mumbai',
      category: 'concert',
      start_at: '2099-01-20T13:30:00.000Z',
      timezone: 'Asia/Kolkata',
      ticket_price: '1200',
      total_seats: 400,
    },
  ])
})

test('missing and impossible values are explained without sending', async () => {
  signIn(admin)
  const sent = mockCreate()
  const { user } = renderApp('/admin/events/new')

  await user.type(screen.getByLabelText('Date'), '2020-01-01')
  await user.type(screen.getByLabelText('Start time'), '10:00')
  await user.type(screen.getByLabelText('Ticket price (₹)'), '12.345')
  await user.type(screen.getByLabelText('Total seats'), '2.5')
  await user.click(screen.getByRole('button', { name: 'Create event' }))

  expect(screen.getByLabelText('Event code')).toHaveAccessibleDescription('Enter an event code.')
  expect(screen.getByLabelText('Name')).toHaveAccessibleDescription('Enter a name.')
  expect(screen.getByLabelText('Venue')).toHaveAccessibleDescription('Enter a venue.')
  expect(screen.getByLabelText('Category')).toHaveAccessibleDescription('Enter a category.')
  expect(screen.getByLabelText('Date')).toHaveAccessibleDescription('Choose a start in the future.')
  expect(screen.getByLabelText('Ticket price (₹)')).toHaveAccessibleDescription(
    'Enter an amount of 0 or more, with at most 2 decimal places.',
  )
  expect(screen.getByLabelText('Total seats')).toHaveAccessibleDescription('Enter a whole number of 0 or more.')
  expect(sent).toEqual([])
})

test('a taken event code is shown on its field', async () => {
  signIn(admin)
  mockCreate(() => apiError(409, 'EVENT_CODE_ALREADY_EXISTS', 'An event with this code already exists.'))
  const { user } = renderApp('/admin/events/new')

  await fillEvent(user)
  await user.click(screen.getByRole('button', { name: 'Create event' }))

  expect(await screen.findByText('An event with this code already exists.')).toBeInTheDocument()
  expect(screen.getByLabelText('Event code')).toHaveAccessibleDescription('An event with this code already exists.')
})
