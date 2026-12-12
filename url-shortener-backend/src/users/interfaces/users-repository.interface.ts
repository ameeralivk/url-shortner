import type { UserDocument } from '../schemas/user.schema.js';

export const USERS_REPOSITORY = Symbol('USERS_REPOSITORY');

export interface CreateUserData {
  name: string;
  email: string;
  password: string;
}

export interface IUsersRepository {
  create(data: CreateUserData): Promise<UserDocument>;
  findByEmail(email: string): Promise<UserDocument | null>;
  findByEmailWithPassword(email: string): Promise<UserDocument | null>;
  findById(id: string): Promise<UserDocument | null>;
  incrementTokenVersion(id: string): Promise<void>;
}
