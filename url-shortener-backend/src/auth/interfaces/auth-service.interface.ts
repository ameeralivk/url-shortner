import type { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface.js';

export const AUTH_SERVICE = Symbol('AUTH_SERVICE');

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
}

export interface AuthResult {
  accessToken: string;
  user: AuthenticatedUser;
}

export interface IAuthService {
  register(input: RegisterInput): Promise<AuthResult>;
  login(email: string, password: string): Promise<AuthResult>;
  logout(userId: string): Promise<void>;
  getProfile(userId: string): Promise<AuthenticatedUser>;
}
