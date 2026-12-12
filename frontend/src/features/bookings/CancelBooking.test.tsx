import { screen, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { expect, test } from 'vitest'
import { apiError, makeBooking, mockMyBookings, page, signIn, type BookingData } from '../../test/fixtures'
import { renderApp } from '../../test/render'
import { server } from '../../test/server'

/** Serve the bookings, letting a cancellation change the stored booking. */
function mockCancellable(booking: BookingData, respond?: () => Response) {
  let current = booking
  const cancelled: string[] = []
  mockMyBookings(() => HttpResponse.json(page([current])))
  server.use(
    http.post('*/api/bookings/:id/cancel', ({ params }) => {
      cancelled.push(String(params.id))
      if (respond) return respond()
      current = { ...current, status: 'cancelled', cancelled_at: '2098-12-11T10:00:00Z' }
      return HttpResponse.json(current)
    }),
  )
  return cancelled
}

test('a booking can be cancelled after confirming', async () => {
  signIn()
  const booking = makeBooking({ tickets: 2 })
  const cancelled = mockCancellable(booking)
  const { user } = renderApp('/bookings')
  const card = await screen.findByRole('article', { name: 'Margazhi Evening Concert' })

  await user.click(within(card).getByRole('button', { name: 'Cancel booking' }))
  expect(within(card).getByText('Cancel these 2 tickets? This cannot be undone.')).toBeInTheDocument()
  await user.click(within(card).getByRole('button', { name: 'Cancel 2 tickets' }))

  expect(await within(card).findByText('Cancelled')).toBeInTheDocument()
  expect(cancelled).toEqual([booking.id])
  expect(within(card).queryByRole('button', { name: 'Cancel booking' })).not.toBeInTheDocument()
})

test('keeping the booking sends nothing', async () => {
  signIn()
  const cancelled = mockCancellable(makeBooking())
  const { user } = renderApp('/bookings')
  const card = await screen.findByRole('article', { name: 'Margazhi Evening Concert' })

  await user.click(within(card).getByRole('button', { name: 'Cancel booking' }))
  await user.click(within(card).getByRole('button', { name: 'Keep booking' }))

  expect(within(card).getByRole('button', { name: 'Cancel booking' })).toHaveFocus()
  expect(cancelled).toEqual([])
})

test('bookings for events that have started cannot be cancelled', async () => {
  signIn()
  mockCancellable(makeBooking({ event: { ...makeBooking().event, start_at: '2020-01-20T13:30:00Z' } }))
  renderApp('/bookings')
  const card = await screen.findByRole('article', { name: 'Margazhi Evening Concert' })

  expect(within(card).queryByRole('button', { name: 'Cancel booking' })).not.toBeInTheDocument()
  expect(card).toHaveTextContent('This event has started, so the booking can no longer be cancelled.')
})

test('cancelled bookings offer no cancel button', async () => {
  signIn()
  mockCancellable(makeBooking({ status: 'cancelled', cancelled_at: '2098-12-11T10:00:00Z' }))
  renderApp('/bookings')
  const card = await screen.findByRole('article', { name: 'Margazhi Evening Concert' })

  expect(within(card).queryByRole('button', { name: 'Cancel booking' })).not.toBeInTheDocument()
})

test('bookings for removed events can still be cancelled', async () => {
  signIn()
  mockCancellable(makeBooking({ event: { ...makeBooking().event, archived_at: '2098-12-12T10:00:00Z' } }))
  renderApp('/bookings')
  const card = await screen.findByRole('article', { name: 'Margazhi Evening Concert' })

  expect(within(card).getByRole('button', { name: 'Cancel booking' })).toBeInTheDocument()
})

test('a refused cancellation is explained', async () => {
  signIn()
  mockCancellable(makeBooking(), () =>
    apiError(409, 'EVENT_ALREADY_STARTED', 'This event has already started.'),
  )
  const { user } = renderApp('/bookings')
  const card = await screen.findByRole('article', { name: 'Margazhi Evening Concert' })

  await user.click(within(card).getByRole('button', { name: 'Cancel booking' }))
  await user.click(within(card).getByRole('button', { name: 'Cancel 2 tickets' }))

  expect(await within(card).findByRole('alert')).toHaveTextContent('This event has already started.')
})
