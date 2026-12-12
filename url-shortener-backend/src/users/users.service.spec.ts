import { ConflictException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { IUsersRepository } from './interfaces/users-repository.interface.js';
import { UsersService } from './users.service.js';

function createRepositoryMock(): IUsersRepository {
  return {
    create: vi.fn(),
    findByEmail: vi.fn(),
    findByEmailWithPassword: vi.fn(),
    findById: vi.fn(),
    incrementTokenVersion: vi.fn(),
  };
}

describe('UsersService', () => {
  let repository: IUsersRepository;
  let service: UsersService;

  beforeEach(() => {
    repository = createRepositoryMock();
    service = new UsersService(repository);
  });

  describe('register', () => {
    it('hashes the password before storing it and returns the created user', async () => {
      vi.mocked(repository.findByEmail).mockResolvedValue(null);
      vi.mocked(repository.create).mockImplementation(async (data) => {
        expect(data.password).not.toBe('Password@123');
        expect(await bcrypt.compare('Password@123', data.password)).toBe(true);
        return { id: 'user-1', ...data } as never;
      });

      const result = await service.register({
        name: 'John',
        email: 'john@example.com',
        password: 'Password@123',
      });

      expect(result.id).toBe('user-1');
      expect(repository.create).toHaveBeenCalledTimes(1);
    });

    it('throws ConflictException when the email already exists', async () => {
      vi.mocked(repository.findByEmail).mockResolvedValue({ id: 'existing' } as never);

      await expect(
        service.register({
          name: 'John',
          email: 'john@example.com',
          password: 'Password@123',
        }),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(repository.create).not.toHaveBeenCalled();
    });

    it('maps a database duplicate-key race condition to ConflictException', async () => {
      vi.mocked(repository.findByEmail).mockResolvedValue(null);
      vi.mocked(repository.create).mockRejectedValue({ code: 11000 });

      await expect(
        service.register({
          name: 'John',
          email: 'john@example.com',
          password: 'Password@123',
        }),
      ).rejects.toBeInstanceOf(ConflictException);
    });
  });

  describe('validateCredentials', () => {
    it('returns the user when the password matches', async () => {
      const hashed = await bcrypt.hash('Password@123', 10);
      vi.mocked(repository.findByEmailWithPassword).mockResolvedValue({
        id: 'user-1',
        password: hashed,
      } as never);

      const result = await service.validateCredentials(
        'john@example.com',
        'Password@123',
      );

      expect(result?.id).toBe('user-1');
    });

    it('returns null when the user does not exist', async () => {
      vi.mocked(repository.findByEmailWithPassword).mockResolvedValue(null);

      const result = await service.validateCredentials(
        'missing@example.com',
        'Password@123',
      );

      expect(result).toBeNull();
    });

    it('returns null when the password does not match', async () => {
      const hashed = await bcrypt.hash('Password@123', 10);
      vi.mocked(repository.findByEmailWithPassword).mockResolvedValue({
        id: 'user-1',
        password: hashed,
      } as never);

      const result = await service.validateCredentials(
        'john@example.com',
        'WrongPassword@123',
      );

      expect(result).toBeNull();
    });
  });

  describe('toSafeUser', () => {
    it('never exposes the password hash', () => {
      const safeUser = service.toSafeUser({
        id: 'user-1',
        name: 'John',
        email: 'john@example.com',
        password: 'super-secret-hash',
      } as never);

      expect(safeUser).toEqual({ id: 'user-1', name: 'John', email: 'john@example.com' });
      expect(safeUser).not.toHaveProperty('password');
    });
  });
});
