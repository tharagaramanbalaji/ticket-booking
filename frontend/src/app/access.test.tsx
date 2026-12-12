import { act, screen } from '@testing-library/react'
import { http } from 'msw'
import { expect, test } from 'vitest'
import { apiRequest, getSession } from '../services/api-client'
import { apiError, mockLogin, signIn } from '../test/fixtures'
import { renderApp } from '../test/render'
import { server } from '../test/server'

test('visitors are sent to log in first', async () => {
  const { router } = renderApp('/')

  expect(await screen.findByRole('heading', { name: 'Log in to Sabha' })).toBeInTheDocument()
  expect(router.state.location.pathname).toBe('/login')
})

test('after logging in, visitors return to the page they asked for', async () => {
  mockLogin()
  const { user, router } = renderApp('/?name=music')
  await screen.findByRole('heading', { name: 'Log in to Sabha' })

  await user.type(screen.getByLabelText('Email'), 'asha@example.com')
  await user.type(screen.getByLabelText('Password'), 'correct horse battery')
  await user.click(screen.getByRole('button', { name: 'Log in' }))

  await screen.findByRole('heading', { name: "What's on" })
  expect(router.state.location.pathname + router.state.location.search).toBe('/?name=music')
})

test.each(['/login', '/register'])('signed-in users skip %s', async (path) => {
  signIn()
  const { router } = renderApp(path)

  expect(await screen.findByRole('heading', { name: "What's on" })).toBeInTheDocument()
  expect(router.state.location.pathname).toBe('/')
})

test('logging out forgets the user and returns to the login page', async () => {
  signIn()
  const { user, router } = renderApp('/')

  await user.click(await screen.findByRole('button', { name: 'Log out' }))

  expect(await screen.findByRole('heading', { name: 'Log in to Sabha' })).toBeInTheDocument()
  expect(router.state.location.pathname).toBe('/login')
  expect(getSession()).toBeNull()
  expect(screen.queryByText('Asha Rao')).not.toBeInTheDocument()
})

test('an ended session sends the user to log in again with an explanation', async () => {
  signIn()
  server.use(
    http.get('*/api/events', () => apiError(401, 'NOT_AUTHENTICATED', 'Please log in to continue.')),
  )
  const { router } = renderApp('/')
  await screen.findByRole('heading', { name: "What's on" })

  await act(() => apiRequest('/api/events').catch(() => {}))

  expect(await screen.findByRole('heading', { name: 'Log in to Sabha' })).toBeInTheDocument()
  expect(screen.getByRole('status')).toHaveTextContent(
    'Your session has ended. Please log in again.',
  )
  expect(router.state.location.pathname).toBe('/login')
})

test('an unknown address shows a page with a way back', async () => {
  signIn()
  renderApp('/no-such-page')

  expect(await screen.findByRole('heading', { name: 'Page not found' })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Go to events' })).toHaveAttribute('href', '/')
})
