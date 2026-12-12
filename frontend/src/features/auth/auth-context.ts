import { createContext, useContext } from 'react'
import type { User } from '../../services/api-client'

export interface AuthValue {
  user: User | null
  /** Set when the server ended the session, so the login page can say why. */
  notice: string | null
  login: (email: string, password: string) => Promise<void>
  /** Create a customer account, then log in with it. */
  register: (name: string, email: string, password: string) => Promise<void>
  logout: () => void
}

export const AuthContext = createContext<AuthValue | null>(null)

export function useAuth(): AuthValue {
  const auth = useContext(AuthContext)
  if (!auth) throw new Error('useAuth must be used inside AuthProvider')
  return auth
}
