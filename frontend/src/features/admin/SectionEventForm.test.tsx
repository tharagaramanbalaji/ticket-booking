import { screen } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { expect, test } from 'vitest'
import { admin, makeEvent, signIn } from '../../test/fixtures'
import { renderApp } from '../../test/render'
import { server } from '../../test/server'

test('admin can enable ticket sections with stage preset when creating an event', async () => {
  signIn(admin)
  let sent: unknown = null
  server.use(
    http.post('*/api/events', async ({ request }) => {
      sent = await request.json()
      return HttpResponse.json(makeEvent({ id: 'evt-new' }), { status: 201 })
    }),
    http.get('*/api/events/:id', () => HttpResponse.json(makeEvent({ id: 'evt-new' }))),
  )

  const { user } = renderApp('/admin/events/new')

  await user.type(screen.getByLabelText('Event code'), 'MUM-01')
  await user.type(screen.getByLabelText('Name'), 'Mumbai Live')
  await user.type(screen.getByLabelText('Category'), 'concert')
  await user.type(screen.getByLabelText('Venue'), 'NSCI Dome')
  await user.type(screen.getByLabelText('Date'), '2099-02-15')
  await user.type(screen.getByLabelText('Start time'), '19:30')

  await user.click(screen.getByRole('button', { name: 'Use Stage preset (Fanpit / VIP / GA)' }))

  expect(screen.getByLabelText('Zone 1 name')).toHaveValue('Fanpit')
  expect(screen.getByLabelText('Zone 2 name')).toHaveValue('VIP')
  expect(screen.getByLabelText('Zone 3 name')).toHaveValue('GA')

  await user.click(screen.getByRole('button', { name: 'Create event' }))

  expect(await screen.findByRole('heading', { name: 'Margazhi Evening Concert' })).toBeInTheDocument()
  expect(sent).toEqual({
    event_code: 'MUM-01',
    name: 'Mumbai Live',
    description: null,
    venue: 'NSCI Dome',
    category: 'concert',
    start_at: '2099-02-15T14:00:00.000Z',
    timezone: 'Asia/Kolkata',
    sections: [
      { name: 'Fanpit', ticket_price: '2499', total_seats: 50 },
      { name: 'VIP', ticket_price: '1499', total_seats: 150 },
      { name: 'GA', ticket_price: '499', total_seats: 400 },
    ],
  })
})

test('admin can add, remove and validate custom ticket sections', async () => {
  signIn(admin)
  const { user } = renderApp('/admin/events/new')

  await user.type(screen.getByLabelText('Event code'), 'MUM-02')
  await user.type(screen.getByLabelText('Name'), 'Indie Night')
  await user.type(screen.getByLabelText('Category'), 'concert')
  await user.type(screen.getByLabelText('Venue'), 'Dome')
  await user.type(screen.getByLabelText('Date'), '2099-02-15')
  await user.type(screen.getByLabelText('Start time'), '19:30')

  await user.click(screen.getByRole('button', { name: 'Ticket sections' }))
  await user.click(screen.getByRole('button', { name: 'Add zone' }))
  expect(screen.getByLabelText('Zone 3 name')).toBeInTheDocument()

  // Duplicate name and invalid price/seats caught before submit
  await user.type(screen.getByLabelText('Zone 3 name'), 'VIP')
  await user.type(screen.getByLabelText('Zone 3 price (₹)'), '-1')
  await user.type(screen.getByLabelText('Zone 3 seats'), 'abc')
  await user.click(screen.getByRole('button', { name: 'Create event' }))

  expect(screen.getByLabelText('Zone 3 name')).toHaveAccessibleDescription('Zone names must be unique.')
  expect(screen.getByLabelText('Zone 3 price (₹)')).toHaveAccessibleDescription('Enter an amount of 0 or more.')
  expect(screen.getByLabelText('Zone 3 seats')).toHaveAccessibleDescription('Enter a whole number of 0 or more.')

  // Can remove the 3rd zone back down to 2
  const removeButtons = screen.getAllByRole('button', { name: 'Remove' })
  await user.click(removeButtons[2])
  expect(screen.queryByLabelText('Zone 3 name')).not.toBeInTheDocument()
})
