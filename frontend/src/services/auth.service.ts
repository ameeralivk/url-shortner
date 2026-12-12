import { api, unwrap } from './api'
import type { AuthResult, LoginPayload, RegisterPayload, User } from '../types/auth.types'

export const authService = {
  register(payload: RegisterPayload): Promise<AuthResult> {
    return unwrap(api.post('/auth/register', payload))
  },

  login(payload: LoginPayload): Promise<AuthResult> {
    return unwrap(api.post('/auth/login', payload))
  },

  logout(): Promise<null> {
    return unwrap(api.post('/auth/logout'))
  },

  getMe(): Promise<User> {
    return unwrap(api.get('/auth/me'))
  },
}
