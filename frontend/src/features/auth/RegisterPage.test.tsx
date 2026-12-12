import { screen } from '@testing-library/react'
import { delay, http, HttpResponse } from 'msw'
import { expect, test } from 'vitest'
import { apiError, customer, mockLogin } from '../../test/fixtures'
import { renderApp } from '../../test/render'
import { server } from '../../test/server'

type Details = { name?: string; email?: string; password?: string }

function mockRegister(respond: () => Response | Promise<Response> = () => HttpResponse.json(customer, { status: 201 })) {
  const sent: unknown[] = []
  server.use(
    http.post('*/api/auth/register', async ({ request }) => {
      sent.push(await request.json())
      return respond()
    }),
  )
  return sent
}

async function fillIn(user: ReturnType<typeof renderApp>['user'], details: Details) {
  if (details.name) await user.type(screen.getByLabelText('Name'), details.name)
  if (details.email) await user.type(screen.getByLabelText('Email'), details.email)
  if (details.password) await user.type(screen.getByLabelText('Password'), details.password)
  await user.click(screen.getByRole('button', { name: 'Create account' }))
}

const asha = { name: 'Asha Rao', email: 'asha@example.com', password: 'correct horse battery' }

test('the registration page asks for a name, email and password', () => {
  renderApp('/register')

  expect(screen.getByRole('heading', { name: 'Create your Sabha account' })).toBeInTheDocument()
  expect(screen.getByLabelText('Password')).toHaveAccessibleDescription('Use 8 to 128 characters.')
  expect(screen.getByRole('link', { name: 'Log in' })).toHaveAttribute('href', '/login')
})

test('a new customer registers and is logged in straight away', async () => {
  const registered = mockRegister()
  const loggedIn = mockLogin()
  const { user, router } = renderApp('/register')

  await fillIn(user, asha)

  expect(await screen.findByRole('heading', { name: "What's on" })).toBeInTheDocument()
  expect(router.state.location.pathname).toBe('/')
  expect(screen.getByText('Asha Rao')).toBeInTheDocument()
  expect(registered).toEqual([asha])
  expect(loggedIn).toEqual([{ email: asha.email, password: asha.password }])
})

test('missing details are explained without contacting the server', async () => {
  const registered = mockRegister()
  const { user } = renderApp('/register')

  await fillIn(user, {})

  expect(screen.getByLabelText('Name')).toHaveAccessibleDescription('Enter your name.')
  expect(screen.getByLabelText('Email')).toHaveAccessibleDescription('Enter your email address.')
  expect(screen.getByLabelText('Password')).toHaveAccessibleDescription('Enter a password.')
  expect(registered).toEqual([])
})

test.each([
  ['short', 'Use at least 8 characters.'],
  ['x'.repeat(129), 'Use at most 128 characters.'],
])('a password like %s is refused', async (password, message) => {
  const registered = mockRegister()
  const { user } = renderApp('/register')

  await fillIn(user, { ...asha, password })

  expect(screen.getByLabelText('Password')).toHaveAccessibleDescription(message)
  expect(registered).toEqual([])
})

test('a name longer than 100 characters is refused', async () => {
  const registered = mockRegister()
  const { user } = renderApp('/register')

  await fillIn(user, { ...asha, name: 'A'.repeat(101) })

  expect(screen.getByLabelText('Name')).toHaveAccessibleDescription('Use at most 100 characters.')
  expect(registered).toEqual([])
})

test('an email that is already registered is explained on the email field', async () => {
  mockRegister(() =>
    apiError(409, 'EMAIL_ALREADY_REGISTERED', 'An account with this email already exists.'),
  )
  const { user } = renderApp('/register')

  await fillIn(user, asha)

  expect(await screen.findByText('An account with this email already exists.')).toBeInTheDocument()
  expect(screen.getByLabelText('Email')).toHaveAccessibleDescription(
    'An account with this email already exists.',
  )
  expect(screen.getByLabelText('Name')).toHaveValue('Asha Rao')
})

test('field problems found by the server appear on their fields', async () => {
  mockRegister(() =>
    apiError(422, 'VALIDATION_ERROR', 'Some details are not valid.', {
      fields: [{ field: 'body.email', message: 'The email address is not valid.' }],
    }),
  )
  const { user } = renderApp('/register')

  await fillIn(user, { ...asha, email: 'asha@localhost' })

  expect(await screen.findByText('The email address is not valid.')).toBeInTheDocument()
  expect(screen.getByLabelText('Email')).toHaveAttribute('aria-invalid', 'true')
})

test('other failures are shown above the form', async () => {
  mockRegister(() => HttpResponse.error())
  const { user } = renderApp('/register')

  await fillIn(user, asha)

  expect(await screen.findByRole('alert')).toHaveTextContent(/could not reach sabha/i)
})

test('the button shows progress while the account is created', async () => {
  const registered = mockRegister(async () => {
    await delay(50)
    return HttpResponse.json(customer, { status: 201 })
  })
  mockLogin()
  const { user } = renderApp('/register')

  await fillIn(user, asha)

  expect(screen.getByRole('button', { name: 'Creating account…' })).toBeDisabled()
  await screen.findByRole('heading', { name: "What's on" })
  expect(registered).toHaveLength(1)
})
