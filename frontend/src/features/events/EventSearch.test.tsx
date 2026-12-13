import { screen } from '@testing-library/react'
import { HttpResponse } from 'msw'
import { expect, test, vi } from 'vitest'
import { makeEvent, mockEventSearch, page, signIn } from '../../test/fixtures'
import { renderApp } from '../../test/render'

function apiQuery(queries: URLSearchParams[]) {
  return Object.fromEntries(queries.at(-1) ?? [])
}

test('events can be searched by name and location', async () => {
  signIn()
  const queries = mockEventSearch()
  const { user, router } = renderApp('/?page=3')
  await screen.findByRole('article', { name: 'Margazhi Evening Concert' })

  await user.type(screen.getByLabelText('Search'), 'music')
  await user.type(screen.getByLabelText('Location'), 'Chennai')
  await user.click(screen.getByRole('button', { name: 'Search' }))

  await screen.findByRole('article', { name: 'Margazhi Evening Concert' })
  expect(router.state.location.search).toBe('?name=music&venue=Chennai')
  expect(apiQuery(queries)).toEqual({ name: 'music', venue: 'Chennai' })
})

test('a date range covers the whole of both days', async () => {
  signIn()
  const queries = mockEventSearch()
  const { user, router } = renderApp('/')
  await screen.findByRole('article', { name: 'Margazhi Evening Concert' })

  await user.click(screen.getByText('More filters'))
  await user.type(screen.getByLabelText('From'), '2099-01-20')
  await user.type(screen.getByLabelText('To'), '2099-01-21')
  await user.click(screen.getByRole('button', { name: 'Search' }))

  await screen.findByRole('article', { name: 'Margazhi Evening Concert' })
  expect(router.state.location.search).toBe('?from=2099-01-20&to=2099-01-21')
  // Midnight to the last millisecond of the day, in the visitor's timezone (here IST).
  expect(apiQuery(queries)).toEqual({
    start_date: '2099-01-19T18:30:00.000Z',
    end_date: '2099-01-21T18:29:59.999Z',
  })
})

test('dates, category and price range are under more filters', async () => {
  signIn()
  const queries = mockEventSearch()
  const { user } = renderApp('/')
  await screen.findByRole('article', { name: 'Margazhi Evening Concert' })

  await user.click(screen.getByText('More filters'))
  await user.type(screen.getByLabelText('Category'), 'concert')
  await user.type(screen.getByLabelText('Lowest price (₹)'), '100')
  await user.type(screen.getByLabelText('Highest price (₹)'), '500')
  await user.click(screen.getByRole('button', { name: 'Search' }))

  await screen.findByRole('article', { name: 'Margazhi Evening Concert' })
  expect(apiQuery(queries)).toEqual({ category: 'concert', min_price: '100', max_price: '500' })
})

test('a search link fills in the form', async () => {
  signIn()
  const queries = mockEventSearch()
  renderApp('/?name=music&venue=Chennai&min_price=100')

  await screen.findByRole('article', { name: 'Margazhi Evening Concert' })

  expect(screen.getByLabelText('Search')).toHaveValue('music')
  expect(screen.getByLabelText('Location')).toHaveValue('Chennai')
  expect(screen.getByLabelText('Lowest price (₹)')).toHaveValue(100)
  expect(apiQuery(queries)).toEqual({ name: 'music', venue: 'Chennai', min_price: '100' })
})

test('backwards ranges are explained without searching', async () => {
  signIn()
  const queries = mockEventSearch()
  const { user } = renderApp('/')
  await screen.findByRole('article', { name: 'Margazhi Evening Concert' })
  const searchesBefore = queries.length

  await user.click(screen.getByText('More filters'))
  await user.type(screen.getByLabelText('From'), '2099-02-01')
  await user.type(screen.getByLabelText('To'), '2099-01-01')
  await user.type(screen.getByLabelText('Lowest price (₹)'), '900')
  await user.type(screen.getByLabelText('Highest price (₹)'), '100')
  await user.click(screen.getByRole('button', { name: 'Search' }))

  expect(screen.getByLabelText('To')).toHaveAccessibleDescription(
    'Choose a date on or after the From date.',
  )
  expect(screen.getByLabelText('Highest price (₹)')).toHaveAccessibleDescription(
    'Enter an amount no lower than the lowest price.',
  )
  expect(queries).toHaveLength(searchesBefore)
})

test('a search with no matches says so and can be cleared', async () => {
  signIn()
  mockEventSearch((params) =>
    HttpResponse.json(page(params.get('name') ? [] : [makeEvent({ name: 'Everything again' })])),
  )
  const { user, router } = renderApp('/?name=opera')

  expect(await screen.findByText('No events match your search.')).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Clear search' }))

  expect(await screen.findByRole('article', { name: 'Everything again' })).toBeInTheDocument()
  expect(router.state.location.search).toBe('')
  expect(screen.getByLabelText('Search')).toHaveValue('')
})

test('on a wide screen the dates sit in the main row', async () => {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: true,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }))
  signIn()
  mockEventSearch()
  renderApp('/?from=2099-01-20')
  await screen.findByRole('article', { name: 'Margazhi Evening Concert' })

  // Visible without opening "More filters", which stays closed.
  expect(screen.getByLabelText('From')).toBeVisible()
  expect(screen.getByLabelText('From')).toHaveValue('2099-01-20')
  expect(screen.getByLabelText('Category')).not.toBeVisible()
  vi.unstubAllGlobals()
})

test('active searches announce how many events matched and can be cleared', async () => {
  signIn()
  mockEventSearch((params) =>
    HttpResponse.json(
      page(
        params.get('name')
          ? [makeEvent({ id: '1', name: 'Jazz Night' }), makeEvent({ id: '2', name: 'Folk Night' })]
          : [makeEvent({ id: '3', name: 'All Events Show' })],
      ),
    ),
  )
  const { user, router } = renderApp('/?name=Night')

  await screen.findByRole('article', { name: 'Jazz Night' })
  expect(screen.getByRole('status')).toHaveTextContent('2 events found')

  await user.click(screen.getByRole('button', { name: 'Clear filters' }))

  expect(await screen.findByRole('article', { name: 'All Events Show' })).toBeInTheDocument()
  expect(router.state.location.search).toBe('')
  expect(screen.getByLabelText('Search')).toHaveValue('')
})
