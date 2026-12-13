import { screen, within } from '@testing-library/react'
import { delay, HttpResponse } from 'msw'
import { expect, test } from 'vitest'
import {
  apiError,
  customer,
  makeEvent,
  mockEventSearch,
  mockLogin,
  page,
  signIn,
} from '../../test/fixtures'
import { renderApp } from '../../test/render'

function stubFor(name: string) {
  return screen.getByRole('article', { name })
}

test('upcoming events are listed with a picture and the facts needed to choose', async () => {
  signIn()
  mockEventSearch(() =>
    HttpResponse.json(
      page([
        makeEvent({ name: 'Margazhi Evening Concert', available_seats: 142 }),
        makeEvent({
          name: "Founders' Talk",
          category: 'talk',
          venue: 'Guindy Tech Park, Chennai',
          ticket_price: '0.00',
          available_seats: 3,
        }),
      ]),
    ),
  )
  renderApp('/')

  const concert = await screen.findByRole('article', { name: 'Margazhi Evening Concert' })
  expect(within(concert).getByText('Mylapore Arts Hall, Chennai')).toBeInTheDocument()
  expect(within(concert).getByText(/Tue 20 Jan 2099 · 7:00 pm IST/)).toBeInTheDocument()
  expect(within(concert).getByText('₹499')).toBeInTheDocument()
  expect(within(concert).getByText('142 seats left')).toBeInTheDocument()
  expect(within(concert).getByRole('link', { name: 'Book tickets' })).toHaveAttribute(
    'href',
    expect.stringMatching(/^\/events\/.+\/book$/),
  )
  // The category's picture is decorative: the name already says what the event is.
  expect(concert.querySelector('img')).toHaveAttribute('src', '/events/concert.svg')
  expect(concert.querySelector('img')).toHaveAttribute('alt', '')
  expect(concert.querySelector('img')).toHaveAttribute('width', '640')
  expect(concert.querySelector('img')).toHaveAttribute('height', '360')

  const talk = stubFor("Founders' Talk")
  expect(within(talk).getByText('Free')).toBeInTheDocument()
  expect(within(talk).getByText('Only 3 seats left')).toBeInTheDocument()
  expect(talk.querySelector('img')).toHaveAttribute('src', '/events/talk.svg')
})

test('each ticket links to the event page', async () => {
  signIn()
  const event = makeEvent()
  mockEventSearch(() => HttpResponse.json(page([event])))
  renderApp('/')

  const link = await screen.findByRole('link', { name: 'Margazhi Evening Concert' })

  expect(link).toHaveAttribute('href', `/events/${event.id}`)
})

test('sold-out events cannot be booked', async () => {
  signIn()
  mockEventSearch(() => HttpResponse.json(page([makeEvent({ available_seats: 0 })])))
  renderApp('/')

  const stub = await screen.findByRole('article', { name: 'Margazhi Evening Concert' })

  expect(within(stub).getByRole('button', { name: 'Sold out' })).toBeDisabled()
})

test('Book tickets opens the booking page', async () => {
  signIn()
  const event = makeEvent()
  mockEventSearch(() => HttpResponse.json(page([event])))
  const { user, router } = renderApp('/')

  const row = await screen.findByRole('article', { name: 'Margazhi Evening Concert' })
  await user.click(within(row).getByRole('link', { name: 'Book tickets' }))

  expect(router.state.location.pathname).toBe(`/events/${event.id}/book`)
})

test('events in other categories get a general picture', async () => {
  signIn()
  mockEventSearch(() => HttpResponse.json(page([makeEvent({ category: 'Poetry reading' })])))
  renderApp('/')

  const row = await screen.findByRole('article', { name: 'Margazhi Evening Concert' })
  expect(row.querySelector('img')).toHaveAttribute('src', '/events/event.svg')
})

test('admins see events but cannot book them', async () => {
  signIn({ ...customer, role: 'admin', name: 'Event Admin' })
  mockEventSearch()
  renderApp('/')

  const stub = await screen.findByRole('article', { name: 'Margazhi Evening Concert' })

  expect(within(stub).getByRole('button', { name: 'Book tickets' })).toBeDisabled()
  expect(within(stub).getByRole('button', { name: 'Book tickets' })).toHaveAccessibleDescription(
    'Admins cannot book tickets.',
  )
})

test('a loading message shows while events arrive', async () => {
  signIn()
  mockEventSearch(async () => {
    await delay(50)
    return HttpResponse.json(page([makeEvent()]))
  })
  renderApp('/')

  expect(await screen.findByRole('status')).toHaveTextContent('Loading events…')
  expect(await screen.findByRole('article', { name: 'Margazhi Evening Concert' })).toBeInTheDocument()
})

test('an empty list says so', async () => {
  signIn()
  mockEventSearch(() => HttpResponse.json(page([])))
  renderApp('/')

  expect(await screen.findByText('No upcoming events yet.')).toBeInTheDocument()
})

test('a failed load explains itself and can be retried', async () => {
  signIn()
  let calls = 0
  mockEventSearch(() =>
    ++calls === 1
      ? apiError(500, 'INTERNAL_ERROR', 'Something went wrong on our side.')
      : HttpResponse.json(page([makeEvent()])),
  )
  const { user } = renderApp('/')

  expect(await screen.findByRole('alert')).toHaveTextContent('Something went wrong on our side.')
  await user.click(screen.getByRole('button', { name: 'Try again' }))

  expect(await screen.findByRole('article', { name: 'Margazhi Evening Concert' })).toBeInTheDocument()
})

test('long lists come in pages', async () => {
  signIn()
  const queries = mockEventSearch((params) =>
    HttpResponse.json(
      page([makeEvent({ name: `Event on page ${params.get('page') ?? '1'}` })], {
        page: Number(params.get('page') ?? 1),
        total: 45,
      }),
    ),
  )
  const { user, router } = renderApp('/')

  await screen.findByRole('article', { name: 'Event on page 1' })
  expect(screen.getByText('Page 1 of 3')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Previous page' })).toHaveAttribute('aria-disabled', 'true')

  await user.click(screen.getByRole('link', { name: 'Next page' }))

  expect(await screen.findByRole('article', { name: 'Event on page 2' })).toBeInTheDocument()
  expect(screen.getByText('Page 2 of 3')).toBeInTheDocument()
  expect(router.state.location.search).toBe('?page=2')
  expect(queries.at(-1)?.get('page')).toBe('2')
})

test('logging out forgets the events seen, so the next user never sees them', async () => {
  signIn()
  let calls = 0
  mockEventSearch(async () => {
    calls += 1
    if (calls === 1) return HttpResponse.json(page([makeEvent({ name: 'Seen by Asha' })]))
    await delay(50)
    return HttpResponse.json(page([makeEvent({ name: 'Seen by Ravi' })]))
  })
  mockLogin()
  const { user } = renderApp('/')
  await screen.findByRole('article', { name: 'Seen by Asha' })

  await user.click(screen.getByRole('button', { name: 'Log out' }))
  await user.type(await screen.findByLabelText('Email'), 'ravi@example.com')
  await user.type(screen.getByLabelText('Password'), 'correct horse battery')
  await user.click(screen.getByRole('button', { name: 'Log in' }))

  expect(await screen.findByRole('status')).toHaveTextContent('Loading events…')
  expect(screen.queryByRole('article', { name: 'Seen by Asha' })).not.toBeInTheDocument()
  expect(await screen.findByRole('article', { name: 'Seen by Ravi' })).toBeInTheDocument()
})
