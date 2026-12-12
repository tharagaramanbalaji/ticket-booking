import { useMemo, useState, type ReactNode } from 'react'
import { apiRequest, getSession, saveSession, type LoginResponse } from '../../services/api-client'
import { AuthContext, type AuthValue } from './auth-context'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState(getSession)

  const value = useMemo<AuthValue>(() => {
    async function login(email: string, password: string) {
      const response = await apiRequest<LoginResponse>('/api/auth/login', {
        method: 'POST',
        body: { email, password },
      })
      setSession(saveSession(response))
    }

    return {
      user: session?.user ?? null,
      login,
      async register(name, email, password) {
        await apiRequest('/api/auth/register', { method: 'POST', body: { name, email, password } })
        await login(email, password)
      },
    }
  }, [session])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
