import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import {
  apiRequest,
  clearSession,
  getSession,
  onSessionExpired,
  saveSession,
  type LoginResponse,
} from '../../services/api-client'
import { AuthContext, type AuthValue } from './auth-context'

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const [session, setSession] = useState(getSession)
  const [notice, setNotice] = useState<string | null>(null)

  useEffect(
    () =>
      onSessionExpired(() => {
        queryClient.clear()
        setSession(null)
        setNotice('Your session has ended. Please log in again.')
      }),
    [queryClient],
  )

  const value = useMemo<AuthValue>(() => {
    async function login(email: string, password: string) {
      const response = await apiRequest<LoginResponse>('/api/auth/login', {
        method: 'POST',
        body: { email, password },
      })
      setSession(saveSession(response))
      setNotice(null)
    }

    return {
      user: session?.user ?? null,
      notice,
      login,
      async register(name, email, password) {
        await apiRequest('/api/auth/register', { method: 'POST', body: { name, email, password } })
        await login(email, password)
      },
      logout() {
        clearSession()
        // Cached pages of one user must never be shown to the next.
        queryClient.clear()
        setSession(null)
        setNotice(null)
      },
    }
  }, [session, notice, queryClient])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
