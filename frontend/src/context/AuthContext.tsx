import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { ApiError } from '../services/api'
import { authService } from '../services/auth.service'
import type { LoginPayload, RegisterPayload, User } from '../types/auth.types'
import { AuthContext } from './auth-context'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [isInitializing, setIsInitializing] = useState(true)

  useEffect(() => {
    authService
      .getMe()
      .then(setUser)
      .catch(() => setUser(null))
      .finally(() => setIsInitializing(false))
  }, [])

  const login = useCallback(async (payload: LoginPayload) => {
    const result = await authService.login(payload)
    setUser(result.user)
  }, [])

  const register = useCallback(async (payload: RegisterPayload) => {
    const result = await authService.register(payload)
    setUser(result.user)
  }, [])

  const logout = useCallback(async () => {
    try {
      await authService.logout()
    } catch (error) {
      if (!(error instanceof ApiError) || error.statusCode !== 401) {
        throw error
      }
    } finally {
      setUser(null)
    }
  }, [])

  return (
    <AuthContext.Provider
      value={{ user, isAuthenticated: user !== null, isInitializing, login, register, logout }}
    >
      {children}
    </AuthContext.Provider>
  )
}
