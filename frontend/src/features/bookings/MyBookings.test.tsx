import { screen, within } from '@testing-library/react'
import { HttpResponse } from 'msw'
import { expect, test } from 'vitest'
import {
  admin,
  apiError,
  makeBooking,
  mockEventSearch,
  mockMyBookings,
  page,
  signIn,
} from '../../test/fixtures'
import { renderApp } from '../../test/render'

test('customers reach their bookings from the main menu', async () => {
  signIn()
  mockEventSearch()
  mockMyBookings()
  const { user, router } = renderApp('/')

  await user.click(await screen.findByRole('link', { name: 'My bookings' }))

  expect(router.state.location.pathname).toBe('/bookings')
  expect(await screen.findByRole('heading', { name: 'My bookings' })).toBeInTheDocument()
})

test('each booking shows the event, tickets, total and reference', async () => {
  signIn()
  mockMyBookings(() =>
    HttpResponse.json(page([makeBooking({ id: 'ab12cd34-0000-4000-9000-000000000001', tickets: 3, total_price: '1497.00' })])),
  )
  renderApp('/bookings')

  const booking = await screen.findByRole('article', { name: 'Margazhi Evening Concert' })
  expect(booking).toHaveTextContent('Tue 20 Jan 2099 · 7:00 pm IST')
  expect(booking).toHaveTextContent('Mylapore Arts Hall, Chennai')
  expect(booking).toHaveTextContent('3 tickets')
  expect(booking).toHaveTextContent('₹1,497')
  expect(booking).toHaveTextContent('AB12CD34')
  expect(within(booking).getByText('Confirmed')).toBeInTheDocument()
})

test('cancelled bookings and removed events are marked', async () => {
  signIn()
  mockMyBookings(() =>
    HttpResponse.json(
      page([
        makeBooking({ status: 'cancelled', cancelled_at: '2098-12-11T10:00:00Z' }),
        makeBooking({
          event: { ...makeBooking().event, name: 'Indie Rock Night', archived_at: '2098-12-12T10:00:00Z' },
        }),
      ]),
    ),
  )
  renderApp('/bookings')

  const cancelled = await screen.findByRole('article', { name: 'Margazhi Evening Concert' })
  expect(within(cancelled).getByText('Cancelled')).toBeInTheDocument()
  const removed = screen.getByRole('article', { name: 'Indie Rock Night' })
  expect(removed).toHaveTextContent('The organiser has removed this event.')
})

test('with no bookings, the page points to the events', async () => {
  signIn()
  mockMyBookings(() => HttpResponse.json(page([])))
  renderApp('/bookings')

  expect(await screen.findByText('You have no bookings yet.')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Browse events' })).toHaveAttribute('href', '/')
})

test('bookings come in pages', async () => {
  signIn()
  const queries = mockMyBookings((params) =>
    HttpResponse.json(
      page([makeBooking({ event: { ...makeBooking().event, name: `Page ${params.get('page') ?? '1'} event` } })], {
        page: Number(params.get('page') ?? 1),
        total: 40,
      }),
    ),
  )
  const { user } = renderApp('/bookings')
  await screen.findByRole('article', { name: 'Page 1 event' })

  await user.click(screen.getByRole('link', { name: 'Next page' }))

  expect(await screen.findByRole('article', { name: 'Page 2 event' })).toBeInTheDocument()
  expect(queries.at(-1)?.get('page')).toBe('2')
})

test('a failed load can be retried', async () => {
  signIn()
  let calls = 0
  mockMyBookings(() => (++calls === 1 ? apiError(500, 'INTERNAL_ERROR', 'Something went wrong.') : HttpResponse.json(page([makeBooking()]))))
  const { user } = renderApp('/bookings')

  expect(await screen.findByRole('alert')).toHaveTextContent('Something went wrong.')
  await user.click(screen.getByRole('button', { name: 'Try again' }))

  expect(await screen.findByRole('article', { name: 'Margazhi Evening Concert' })).toBeInTheDocument()
})

test('admins have no bookings menu', async () => {
  signIn(admin)
  mockEventSearch()
  renderApp('/')

  await screen.findByRole('article', { name: 'Margazhi Evening Concert' })
  expect(screen.queryByRole('link', { name: 'My bookings' })).not.toBeInTheDocument()
})
