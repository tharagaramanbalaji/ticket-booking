import { http, HttpResponse } from 'msw'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { server } from '../test/server'
import {
  ApiError,
  apiRequest,
  clearSession,
  getSession,
  onSessionExpired,
  saveSession,
} from './api-client'

const user = {
  id: '6f0c2c1e-6c53-4d0b-9a55-0f4f1d1f7a10',
  name: 'Asha Rao',
  email: 'asha@example.com',
  role: 'customer' as const,
  created_at: '2027-01-05T09:30:00Z',
}

function signIn(expiresIn = 1800) {
  saveSession({ access_token: 'token-123', token_type: 'bearer', expires_in: expiresIn, user })
}

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllEnvs()
})

describe('apiRequest', () => {
  test('sends JSON and returns the parsed response', async () => {
    let received: unknown
    server.use(
      http.post('*/api/echo', async ({ request }) => {
        received = await request.json()
        return HttpResponse.json({ ok: true }, { status: 201 })
      }),
    )

    const result = await apiRequest('/api/echo', { method: 'POST', body: { tickets: 2 } })

    expect(received).toEqual({ tickets: 2 })
    expect(result).toEqual({ ok: true })
  })

  test('returns nothing for an empty response', async () => {
    server.use(http.delete('*/api/thing', () => new HttpResponse(null, { status: 204 })))

    await expect(apiRequest('/api/thing', { method: 'DELETE' })).resolves.toBeUndefined()
  })

  test('sends the token of the signed-in user', async () => {
    let authorization: string | null = null
    server.use(
      http.get('*/api/me', ({ request }) => {
        authorization = request.headers.get('Authorization')
        return HttpResponse.json({})
      }),
    )
    signIn()

    await apiRequest('/api/me')

    expect(authorization).toBe('Bearer token-123')
  })

  test('sends no token when nobody is signed in', async () => {
    let authorization: string | null = 'unset'
    server.use(
      http.get('*/api/me', ({ request }) => {
        authorization = request.headers.get('Authorization')
        return HttpResponse.json({})
      }),
    )

    await apiRequest('/api/me')

    expect(authorization).toBeNull()
  })

  test('turns the error format into an ApiError', async () => {
    const error = {
      code: 'INSUFFICIENT_SEATS',
      message: 'Only 1 seat is available.',
      details: { requested: 2, available: 1 },
    }
    server.use(http.post('*/api/book', () => HttpResponse.json({ error }, { status: 409 })))

    const failure = await apiRequest('/api/book', { method: 'POST', body: {} }).catch((e: ApiError) => e)

    expect(failure).toBeInstanceOf(ApiError)
    expect(failure).toMatchObject({ status: 409, ...error })
  })

  test('explains an error response it cannot read', async () => {
    server.use(http.get('*/api/broken', () => new HttpResponse('Bad gateway', { status: 502 })))

    const failure = await apiRequest<never>('/api/broken').catch((e: ApiError) => e)

    expect(failure).toMatchObject({ status: 502, code: 'UNEXPECTED_RESPONSE' })
    expect(failure.message).toMatch(/something went wrong/i)
  })

  test('explains when the server cannot be reached', async () => {
    server.use(http.get('*/api/down', () => HttpResponse.error()))

    const failure = await apiRequest<never>('/api/down').catch((e: ApiError) => e)

    expect(failure).toMatchObject({ status: 0, code: 'NETWORK_ERROR' })
    expect(failure.message).toMatch(/could not reach/i)
  })

  test('ends the session when the server no longer accepts the token', async () => {
    const expired = vi.fn()
    const stopListening = onSessionExpired(expired)
    server.use(
      http.get('*/api/me', () =>
        HttpResponse.json(
          { error: { code: 'NOT_AUTHENTICATED', message: 'Please log in to continue.', details: null } },
          { status: 401 },
        ),
      ),
    )
    signIn()

    await apiRequest('/api/me').catch(() => {})

    expect(getSession()).toBeNull()
    expect(expired).toHaveBeenCalledOnce()
    stopListening()
  })

  test('does not report an expired session for a failed login', async () => {
    const expired = vi.fn()
    const stopListening = onSessionExpired(expired)
    server.use(
      http.post('*/api/auth/login', () =>
        HttpResponse.json(
          { error: { code: 'INVALID_CREDENTIALS', message: 'Wrong email or password.', details: null } },
          { status: 401 },
        ),
      ),
    )

    await apiRequest('/api/auth/login', { method: 'POST', body: {} }).catch(() => {})

    expect(expired).not.toHaveBeenCalled()
    stopListening()
  })

  test('uses VITE_API_BASE_URL when configured', async () => {
    vi.stubEnv('VITE_API_BASE_URL', 'https://api.sabha.example.com/')
    let requestedUrl = ''
    server.use(
      http.get('https://api.sabha.example.com/api/health', ({ request }) => {
        requestedUrl = request.url
        return HttpResponse.json({ status: 'ok' })
      }),
    )

    const result = await apiRequest<{ status: string }>('/api/health')

    expect(result).toEqual({ status: 'ok' })
    expect(requestedUrl).toBe('https://api.sabha.example.com/api/health')
  })
})

describe('the session', () => {
  test('keeps the user and token after signing in', () => {
    signIn()

    expect(getSession()).toMatchObject({ token: 'token-123', user })
  })

  test('is forgotten after signing out', () => {
    signIn()

    clearSession()

    expect(getSession()).toBeNull()
  })

  test('is forgotten once the token has expired', () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    signIn(1800)

    vi.advanceTimersByTime(1800 * 1000)

    expect(getSession()).toBeNull()
  })
})
