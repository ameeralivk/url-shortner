import type { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface.js';
import type { UserDocument } from '../schemas/user.schema.js';

export const USERS_SERVICE = Symbol('USERS_SERVICE');

export interface RegisterUserInput {
  name: string;
  email: string;
  password: string;
}

export interface IUsersService {
  register(input: RegisterUserInput): Promise<UserDocument>;
  validateCredentials(email: string, password: string): Promise<UserDocument | null>;
  findById(id: string): Promise<UserDocument | null>;
  invalidateTokens(id: string): Promise<void>;
  toSafeUser(user: UserDocument): AuthenticatedUser;
}
