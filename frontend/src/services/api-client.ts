/**
 * The only place that talks to the backend and handles the login token.
 *
 * The token lives in sessionStorage, so it is forgotten when the tab closes. Page
 * scripts can read sessionStorage, so this does not protect the token from
 * cross-site scripting; keeping it here means it can be replaced in one place.
 */

export type Role = 'customer' | 'admin'

export interface User {
  id: string
  name: string
  email: string
  role: Role
  created_at: string
}

export interface LoginResponse {
  access_token: string
  token_type: string
  expires_in: number
  user: User
}

export interface Session {
  token: string
  user: User
  /** Milliseconds since the epoch. */
  expiresAt: number
}

export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly details: unknown

  constructor(status: number, code: string, message: string, details: unknown = null) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.details = details
  }
}

const SESSION_KEY = 'sabha.session'
const expiredListeners = new Set<() => void>()

export function saveSession(login: LoginResponse): Session {
  const session = {
    token: login.access_token,
    user: login.user,
    expiresAt: Date.now() + login.expires_in * 1000,
  }
  sessionStorage.setItem(SESSION_KEY, JSON.stringify(session))
  return session
}

export function getSession(): Session | null {
  const stored = sessionStorage.getItem(SESSION_KEY)
  if (!stored) return null
  const session = JSON.parse(stored) as Session
  // The server would refuse an expired token anyway; forgetting it early avoids the round trip.
  if (Date.now() >= session.expiresAt) {
    clearSession()
    return null
  }
  return session
}

export function clearSession(): void {
  sessionStorage.removeItem(SESSION_KEY)
}

/** Call the listener whenever the server stops accepting the stored token. */
export function onSessionExpired(listener: () => void): () => void {
  expiredListeners.add(listener)
  return () => expiredListeners.delete(listener)
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE'
  body?: unknown
}

function apiOrigin(): string {
  const configured = import.meta.env.VITE_API_BASE_URL?.trim()
  return configured ? configured : window.location.origin
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const session = getSession()
  const headers: Record<string, string> = { Accept: 'application/json' }
  if (options.body !== undefined) headers['Content-Type'] = 'application/json'
  if (session) headers.Authorization = `Bearer ${session.token}`

  let response: Response
  try {
    response = await fetch(new URL(path, apiOrigin()), {
      method: options.method ?? 'GET',
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    })
  } catch {
    throw new ApiError(
      0,
      'NETWORK_ERROR',
      'Could not reach Sabha. Check your connection and try again.',
    )
  }

  if (response.ok) {
    return (response.status === 204 ? undefined : await response.json()) as T
  }

  const error = await readError(response)
  // Only a request that carried a token can mean the session has ended.
  if (response.status === 401 && session) {
    clearSession()
    expiredListeners.forEach((listener) => listener())
  }
  throw error
}

async function readError(response: Response): Promise<ApiError> {
  try {
    const { error } = await response.json()
    return new ApiError(response.status, error.code, error.message, error.details)
  } catch {
    return new ApiError(
      response.status,
      'UNEXPECTED_RESPONSE',
      'Something went wrong on our side. Please try again.',
    )
  }
}
