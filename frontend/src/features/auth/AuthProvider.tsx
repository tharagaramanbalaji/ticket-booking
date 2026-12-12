import { useMemo, useState, type ReactNode } from 'react'
import { apiRequest, getSession, saveSession, type LoginResponse } from '../../services/api-client'
import { AuthContext, type AuthValue } from './auth-context'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState(getSession)

  const value = useMemo<AuthValue>(
    () => ({
      user: session?.user ?? null,
      async login(email, password) {
        const response = await apiRequest<LoginResponse>('/api/auth/login', {
          method: 'POST',
          body: { email, password },
        })
        setSession(saveSession(response))
      },
    }),
    [session],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
