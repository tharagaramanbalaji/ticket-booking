import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router'
import { NotFoundPage } from '../NotFoundPage'
import { useAuth } from './auth-context'

export interface ReturnState {
  from?: string
}

/** Pages behind this need a login. The backend still checks every request itself. */
export function RequireLogin({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const location = useLocation()
  if (!user) {
    const state: ReturnState = { from: location.pathname + location.search }
    return <Navigate to="/login" replace state={state} />
  }
  return children
}

/**
 * The login and registration pages have nothing to offer someone already logged in.
 * Right after logging in, this also returns them to the page they first asked for.
 */
export function LoggedOutOnly({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const returnTo = (useLocation().state as ReturnState | null)?.from ?? '/'
  return user ? <Navigate to={returnTo} replace /> : children
}

/** Admin pages. Anyone else sees "page not found", as if the page did not exist. */
export function RequireAdmin({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  return user?.role === 'admin' ? children : <NotFoundPage />
}
