import { http, HttpResponse } from 'msw'
import { saveSession, type User } from '../services/api-client'
import { server } from './server'

export const customer: User = {
  id: '6f0c2c1e-6c53-4d0b-9a55-0f4f1d1f7a10',
  name: 'Asha Rao',
  email: 'asha@example.com',
  role: 'customer',
  created_at: '2027-01-05T09:30:00Z',
}

export function loginResponse(user: User = customer) {
  return { access_token: 'token-123', token_type: 'bearer', expires_in: 1800, user }
}

/** Start a test already signed in, as after a successful login. */
export function signIn(user: User = customer) {
  saveSession(loginResponse(user))
}

export function apiError(status: number, code: string, message: string, details: unknown = null) {
  return HttpResponse.json({ error: { code, message, details } }, { status })
}

/** Answer logins with the given handler and record what was sent. */
export function mockLogin(respond: () => Response | Promise<Response> = () => HttpResponse.json(loginResponse())) {
  const sent: unknown[] = []
  server.use(
    http.post('*/api/auth/login', async ({ request }) => {
      sent.push(await request.json())
      return respond()
    }),
  )
  return sent
}
