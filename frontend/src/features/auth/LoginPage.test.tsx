import { screen } from '@testing-library/react'
import { delay, HttpResponse } from 'msw'
import { expect, test } from 'vitest'
import { apiError, loginResponse, mockLogin } from '../../test/fixtures'
import { renderApp } from '../../test/render'

async function fillIn(user: ReturnType<typeof renderApp>['user'], email: string, password: string) {
  if (email) await user.type(screen.getByLabelText('Email'), email)
  if (password) await user.type(screen.getByLabelText('Password'), password)
  await user.click(screen.getByRole('button', { name: 'Log in' }))
}

test('the login page asks for an email and password', () => {
  renderApp('/login')

  expect(screen.getByRole('heading', { name: 'Log in to Sabha' })).toBeInTheDocument()
  expect(screen.getByLabelText('Email')).toHaveAttribute('type', 'email')
  expect(screen.getByLabelText('Password')).toHaveAttribute('type', 'password')
  expect(screen.getByRole('link', { name: 'Create an account' })).toHaveAttribute('href', '/register')
})

test('a customer logs in and sees the events', async () => {
  const sent = mockLogin()
  const { user, router } = renderApp('/login')

  await fillIn(user, 'asha@example.com', 'correct horse battery')

  expect(await screen.findByRole('heading', { name: "What's on" })).toBeInTheDocument()
  expect(router.state.location.pathname).toBe('/')
  expect(screen.getByText('Asha Rao')).toBeInTheDocument()
  expect(sent).toEqual([{ email: 'asha@example.com', password: 'correct horse battery' }])
})

test('empty fields are explained without contacting the server', async () => {
  const sent = mockLogin()
  const { user } = renderApp('/login')

  await fillIn(user, '', '')

  expect(screen.getByLabelText('Email')).toHaveAccessibleDescription('Enter your email address.')
  expect(screen.getByLabelText('Password')).toHaveAccessibleDescription('Enter your password.')
  expect(screen.getByLabelText('Email')).toHaveAttribute('aria-invalid', 'true')
  expect(sent).toEqual([])
})

test('an email without an @ is explained', async () => {
  const sent = mockLogin()
  const { user } = renderApp('/login')

  await fillIn(user, 'asha.example.com', 'correct horse battery')

  expect(screen.getByLabelText('Email')).toHaveAccessibleDescription(
    'Enter an email address like name@example.com.',
  )
  expect(sent).toEqual([])
})

test('wrong details show the reason and keep the email', async () => {
  mockLogin(() => apiError(401, 'INVALID_CREDENTIALS', 'The email or password is incorrect.'))
  const { user } = renderApp('/login')

  await fillIn(user, 'asha@example.com', 'wrong password')

  expect(await screen.findByRole('alert')).toHaveTextContent('The email or password is incorrect.')
  expect(screen.getByLabelText('Email')).toHaveValue('asha@example.com')
  expect(screen.getByLabelText('Password')).toHaveValue('')
})

test('the button shows progress and cannot be pressed twice', async () => {
  const sent = mockLogin(async () => {
    await delay(50)
    return HttpResponse.json(loginResponse())
  })
  const { user } = renderApp('/login')

  await fillIn(user, 'asha@example.com', 'correct horse battery')

  const button = screen.getByRole('button', { name: 'Logging in…' })
  expect(button).toBeDisabled()
  await screen.findByRole('heading', { name: "What's on" })
  expect(sent).toHaveLength(1)
})

test('a server that cannot be reached is explained', async () => {
  mockLogin(() => HttpResponse.error())
  const { user } = renderApp('/login')

  await fillIn(user, 'asha@example.com', 'correct horse battery')

  expect(await screen.findByRole('alert')).toHaveTextContent(/could not reach sabha/i)
})
