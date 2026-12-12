export interface User {
  id: string
  name: string
  email: string
}

export interface AuthResult {
  user: User
  accessToken: string
}

export interface RegisterPayload {
  name: string
  email: string
  password: string
}

export interface LoginPayload {
  email: string
  password: string
}
