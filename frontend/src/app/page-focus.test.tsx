import { screen, waitFor, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { expect, test } from 'vitest'
import { admin, makeBooking, makeEvent, mockEventSearch, mockMyBookings, page, signIn } from '../test/fixtures'
import { renderApp } from '../test/render'
import { server } from '../test/server'

test('each page names itself in the browser title', async () => {
  signIn()
  mockEventSearch()
  mockMyBookings()
  const event = makeEvent({ name: 'Jazz by the Bay' })
  server.use(http.get('*/api/events/:id', ({ params }) => (params.id === 'search' ? undefined : HttpResponse.json(event))))
  const { user } = renderApp('/')

  await waitFor(() => expect(document.title).toBe("What's on · Sabha"))
  await user.click(screen.getByRole('link', { name: 'My bookings' }))
  await waitFor(() => expect(document.title).toBe('My bookings · Sabha'))
})

test('an event page is titled with the event', async () => {
  signIn()
  const event = makeEvent({ name: 'Jazz by the Bay' })
  server.use(http.get('*/api/events/:id', ({ params }) => (params.id === 'search' ? undefined : HttpResponse.json(event))))
  renderApp(`/events/${event.id}`)

  await waitFor(() => expect(document.title).toBe('Jazz by the Bay · Sabha'))
})

test('the login page is titled', () => {
  renderApp('/login')
  expect(document.title).toBe('Log in · Sabha')
})

test('moving to another page puts focus on its heading', async () => {
  signIn()
  mockEventSearch()
  mockMyBookings()
  const { user } = renderApp('/')
  await screen.findByRole('article', { name: 'Margazhi Evening Concert' })

  await user.click(screen.getByRole('link', { name: 'My bookings' }))

  await waitFor(() => expect(screen.getByRole('heading', { level: 1, name: 'My bookings' })).toHaveFocus())
})

test('a form with problems moves focus to the first one', async () => {
  signIn(admin)
  const { user } = renderApp('/admin/events/new')

  await user.click(screen.getByRole('button', { name: 'Create event' }))

  expect(screen.getByLabelText('Event code')).toHaveFocus()
})

test('registering with problems moves focus to the first one', async () => {
  const { user } = renderApp('/register')

  await user.type(screen.getByLabelText('Name'), 'Asha')
  await user.click(screen.getByRole('button', { name: 'Create account' }))

  expect(screen.getByLabelText('Email')).toHaveFocus()
})

test('a cancelled booking is announced and focus stays on the booking', async () => {
  signIn()
  let current = makeBooking()
  mockMyBookings(() => HttpResponse.json(page([current])))
  server.use(
    http.post('*/api/bookings/:id/cancel', () => {
      current = { ...current, status: 'cancelled', cancelled_at: '2098-12-11T10:00:00Z' }
      return HttpResponse.json(current)
    }),
  )
  const { user } = renderApp('/bookings')
  const card = await screen.findByRole('article', { name: 'Margazhi Evening Concert' })

  await user.click(within(card).getByRole('button', { name: 'Cancel booking' }))
  await user.click(within(card).getByRole('button', { name: 'Cancel 2 tickets' }))

  await waitFor(() => expect(within(card).getByRole('status')).toHaveTextContent('Booking cancelled.'))
  expect(within(card).getByRole('heading', { name: 'Margazhi Evening Concert' })).toHaveFocus()
})

test('a skip link jumps straight to the main content', async () => {
  signIn()
  mockEventSearch()
  renderApp('/')
  await screen.findByRole('article', { name: 'Margazhi Evening Concert' })

  const skip = screen.getByRole('link', { name: 'Skip to content' })
  expect(skip).toHaveAttribute('href', '#main-content')
  expect(screen.getByRole('main')).toHaveAttribute('id', 'main-content')
})
