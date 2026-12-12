import { screen } from '@testing-library/react'
import { delay, http, HttpResponse } from 'msw'
import { expect, test } from 'vitest'
import { apiError, makeEvent, signIn, type EventData } from '../../test/fixtures'
import { renderApp } from '../../test/render'
import { server } from '../../test/server'

function mockEvent(event: EventData | (() => Response | Promise<Response>)) {
  server.use(
    http.get('*/api/events/:id', () =>
      typeof event === 'function' ? event() : HttpResponse.json(event),
    ),
  )
}

test('the event page shows everything about the event', async () => {
  signIn()
  const event = makeEvent({ total_seats: 300, available_seats: 142 })
  mockEvent(event)
  renderApp(`/events/${event.id}`)

  expect(await screen.findByRole('heading', { level: 1, name: 'Margazhi Evening Concert' })).toBeInTheDocument()
  expect(screen.getByText('Carnatic vocal concert with violin and mridangam.')).toBeInTheDocument()
  expect(screen.getByText('Mylapore Arts Hall, Chennai')).toBeInTheDocument()
  expect(screen.getByText(/Tue 20 Jan 2099 · 7:00 pm IST/)).toBeInTheDocument()
  expect(screen.getByText('per ticket').parentElement).toHaveTextContent('₹499 per ticket')
  expect(screen.getByTestId('seats-left')).toHaveTextContent('142 of 300 seats left')
  expect(screen.getByRole('link', { name: 'All events' })).toHaveAttribute('href', '/')
  expect(screen.getByRole('link', { name: 'Book tickets' })).toHaveAttribute('href', `/events/${event.id}/book`)
  expect(document.querySelector('img')).toHaveAttribute('src', '/events/concert.svg')
})

test('an event that has started explains that booking is closed', async () => {
  signIn()
  const event = makeEvent({ start_at: '2020-01-20T13:30:00Z' })
  mockEvent(event)
  renderApp(`/events/${event.id}`)

  expect(await screen.findByText('This event has started, so booking is closed.')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /book/i })).not.toBeInTheDocument()
})

test('a missing or archived event shows a page with a way back', async () => {
  signIn()
  mockEvent(() => apiError(404, 'EVENT_NOT_FOUND', 'This event does not exist.'))
  renderApp('/events/00000000-0000-4000-8000-000000000999')

  expect(await screen.findByRole('heading', { name: 'Event not found' })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'See all events' })).toHaveAttribute('href', '/')
})

test('a loading message shows while the event arrives', async () => {
  signIn()
  const event = makeEvent()
  mockEvent(async () => {
    await delay(50)
    return HttpResponse.json(event)
  })
  renderApp(`/events/${event.id}`)

  expect(await screen.findByRole('status')).toHaveTextContent('Loading event…')
  expect(await screen.findByRole('heading', { level: 1, name: 'Margazhi Evening Concert' })).toBeInTheDocument()
})

test('a failed load explains itself and can be retried', async () => {
  signIn()
  const event = makeEvent()
  let calls = 0
  mockEvent(() =>
    ++calls === 1 ? apiError(500, 'INTERNAL_ERROR', 'Something went wrong on our side.') : HttpResponse.json(event),
  )
  const { user } = renderApp(`/events/${event.id}`)

  expect(await screen.findByRole('alert')).toHaveTextContent('Something went wrong on our side.')
  await user.click(screen.getByRole('button', { name: 'Try again' }))

  expect(await screen.findByRole('heading', { level: 1, name: 'Margazhi Evening Concert' })).toBeInTheDocument()
})
