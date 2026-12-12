import { NotFoundException, UnauthorizedException } from '@nestjs/common';
import type { JwtService } from '@nestjs/jwt';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { IUsersService } from '../users/interfaces/users-service.interface.js';
import { AuthService } from './auth.service.js';

function createUsersServiceMock(): IUsersService {
  return {
    register: vi.fn(),
    validateCredentials: vi.fn(),
    findById: vi.fn(),
    invalidateTokens: vi.fn(),
    toSafeUser: vi.fn(),
  };
}

function createJwtServiceMock(): JwtService {
  return { signAsync: vi.fn().mockResolvedValue('signed.jwt.token') } as never;
}

describe('AuthService', () => {
  let usersService: IUsersService;
  let jwtService: JwtService;
  let authService: AuthService;

  beforeEach(() => {
    usersService = createUsersServiceMock();
    jwtService = createJwtServiceMock();
    authService = new AuthService(usersService, jwtService);
  });

  describe('register', () => {
    it('registers the user and issues a signed access token', async () => {
      vi.mocked(usersService.register).mockResolvedValue({
        id: 'user-1',
        tokenVersion: 0,
      } as never);
      vi.mocked(usersService.toSafeUser).mockReturnValue({
        id: 'user-1',
        name: 'John',
        email: 'john@example.com',
      });

      const result = await authService.register({
        name: 'John',
        email: 'john@example.com',
        password: 'Password@123',
      });

      expect(result.accessToken).toBe('signed.jwt.token');
      expect(result.user.email).toBe('john@example.com');
      expect(jwtService.signAsync).toHaveBeenCalledWith({
        sub: 'user-1',
        tokenVersion: 0,
      });
    });
  });

  describe('login', () => {
    it('issues an access token for valid credentials', async () => {
      vi.mocked(usersService.validateCredentials).mockResolvedValue({
        id: 'user-1',
        tokenVersion: 2,
      } as never);
      vi.mocked(usersService.toSafeUser).mockReturnValue({
        id: 'user-1',
        name: 'John',
        email: 'john@example.com',
      });

      const result = await authService.login('john@example.com', 'Password@123');

      expect(result.accessToken).toBe('signed.jwt.token');
      expect(jwtService.signAsync).toHaveBeenCalledWith({
        sub: 'user-1',
        tokenVersion: 2,
      });
    });

    it('throws UnauthorizedException for invalid credentials, without leaking details', async () => {
      vi.mocked(usersService.validateCredentials).mockResolvedValue(null);

      await expect(
        authService.login('john@example.com', 'WrongPassword@123'),
      ).rejects.toBeInstanceOf(UnauthorizedException);
    });
  });

  describe('logout', () => {
    it('invalidates all previously issued tokens for the user', async () => {
      await authService.logout('user-1');

      expect(usersService.invalidateTokens).toHaveBeenCalledWith('user-1');
    });
  });

  describe('getProfile', () => {
    it('returns the safe profile for an existing user', async () => {
      vi.mocked(usersService.findById).mockResolvedValue({ id: 'user-1' } as never);
      vi.mocked(usersService.toSafeUser).mockReturnValue({
        id: 'user-1',
        name: 'John',
        email: 'john@example.com',
      });

      const profile = await authService.getProfile('user-1');

      expect(profile).toEqual({ id: 'user-1', name: 'John', email: 'john@example.com' });
    });

    it('throws NotFoundException when the user no longer exists', async () => {
      vi.mocked(usersService.findById).mockResolvedValue(null);

      await expect(authService.getProfile('missing')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });
});
