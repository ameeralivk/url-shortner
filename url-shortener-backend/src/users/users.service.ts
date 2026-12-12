import { ConflictException, Inject, Injectable } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import type { AuthenticatedUser } from '../common/interfaces/authenticated-user.interface.js';
import { USERS_REPOSITORY } from './interfaces/users-repository.interface.js';
import type { IUsersRepository } from './interfaces/users-repository.interface.js';
import type {
  IUsersService,
  RegisterUserInput,
} from './interfaces/users-service.interface.js';
import type { UserDocument } from './schemas/user.schema.js';

const SALT_ROUNDS = 10;

interface MongoDuplicateKeyError {
  code: number;
}

function isDuplicateKeyError(error: unknown): error is MongoDuplicateKeyError {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as MongoDuplicateKeyError).code === 11000
  );
}

@Injectable()
export class UsersService implements IUsersService {
  constructor(
    @Inject(USERS_REPOSITORY) private readonly usersRepository: IUsersRepository,
  ) {}

  async register(input: RegisterUserInput): Promise<UserDocument> {
    const existing = await this.usersRepository.findByEmail(input.email);
    if (existing) {
      throw new ConflictException('Email is already registered');
    }

    const hashedPassword = await bcrypt.hash(input.password, SALT_ROUNDS);

    try {
      return await this.usersRepository.create({
        name: input.name,
        email: input.email,
        password: hashedPassword,
      });
    } catch (error) {
      if (isDuplicateKeyError(error)) {
        throw new ConflictException('Email is already registered');
      }
      throw error;
    }
  }

  async validateCredentials(
    email: string,
    password: string,
  ): Promise<UserDocument | null> {
    const user = await this.usersRepository.findByEmailWithPassword(email);
    if (!user) {
      return null;
    }

    const isMatch = await bcrypt.compare(password, user.password);
    return isMatch ? user : null;
  }

  async findById(id: string): Promise<UserDocument | null> {
    return this.usersRepository.findById(id);
  }

  async invalidateTokens(id: string): Promise<void> {
    await this.usersRepository.incrementTokenVersion(id);
  }

  toSafeUser(user: UserDocument): AuthenticatedUser {
    return {
      id: user.id,
      name: user.name,
      email: user.email,
    };
  }
}
