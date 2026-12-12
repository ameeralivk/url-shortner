import { ExecutionContext } from '@nestjs/common';
import type { JwtService } from '@nestjs/jwt';
import type { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { IUsersService } from '../../users/interfaces/users-service.interface.js';
import { JwtAuthGuard } from './jwt-auth.guard.js';

function createContext(request: Partial<Request>): ExecutionContext {
  return {
    getHandler: () => vi.fn(),
    getClass: () => vi.fn(),
    switchToHttp: () => ({
      getRequest: () => request,
    }),
  } as unknown as ExecutionContext;
}

describe('JwtAuthGuard', () => {
  let jwtService: JwtService;
  let reflector: Reflector;
  let usersService: IUsersService;
  let guard: JwtAuthGuard;

  beforeEach(() => {
    jwtService = { verifyAsync: vi.fn() } as never;
    reflector = { getAllAndOverride: vi.fn().mockReturnValue(false) } as never;
    usersService = {
      register: vi.fn(),
      validateCredentials: vi.fn(),
      findById: vi.fn(),
      invalidateTokens: vi.fn(),
      toSafeUser: vi.fn(),
    };
    guard = new JwtAuthGuard(jwtService, reflector, usersService);
  });

  it('allows the request through without checking a token for public routes', async () => {
    vi.mocked(reflector.getAllAndOverride).mockReturnValue(true);
    const context = createContext({ headers: {} });

    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(jwtService.verifyAsync).not.toHaveBeenCalled();
  });

  it('rejects a request with no token', async () => {
    const context = createContext({ headers: {}, cookies: {} });

    await expect(guard.canActivate(context)).rejects.toThrow('Authentication token is missing');
  });

  it('rejects a request with an invalid or expired token', async () => {
    vi.mocked(jwtService.verifyAsync).mockRejectedValue(new Error('jwt expired'));
    const context = createContext({
      headers: { authorization: 'Bearer bad.token' },
      cookies: {},
    });

    await expect(guard.canActivate(context)).rejects.toThrow('Invalid or expired token');
  });

  it('rejects a token whose tokenVersion no longer matches the stored user (logout invalidation)', async () => {
    vi.mocked(jwtService.verifyAsync).mockResolvedValue({ sub: 'user-1', tokenVersion: 1 });
    vi.mocked(usersService.findById).mockResolvedValue({
      id: 'user-1',
      tokenVersion: 2,
    } as never);
    const context = createContext({
      headers: { authorization: 'Bearer old.token' },
      cookies: {},
    });

    await expect(guard.canActivate(context)).rejects.toThrow('Invalid or expired token');
  });

  it('rejects a token for a user that no longer exists', async () => {
    vi.mocked(jwtService.verifyAsync).mockResolvedValue({ sub: 'deleted-user', tokenVersion: 0 });
    vi.mocked(usersService.findById).mockResolvedValue(null);
    const context = createContext({
      headers: { authorization: 'Bearer token' },
      cookies: {},
    });

    await expect(guard.canActivate(context)).rejects.toThrow('Invalid or expired token');
  });

  it('allows the request and attaches the safe user when the token is valid', async () => {
    vi.mocked(jwtService.verifyAsync).mockResolvedValue({ sub: 'user-1', tokenVersion: 3 });
    vi.mocked(usersService.findById).mockResolvedValue({
      id: 'user-1',
      tokenVersion: 3,
    } as never);
    vi.mocked(usersService.toSafeUser).mockReturnValue({
      id: 'user-1',
      name: 'John',
      email: 'john@example.com',
    });
    const request: Partial<Request> & { user?: unknown } = {
      headers: { authorization: 'Bearer good.token' },
      cookies: {},
    };
    const context = createContext(request);

    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(request.user).toEqual({ id: 'user-1', name: 'John', email: 'john@example.com' });
  });

  it('falls back to the cookie when no Authorization header is present', async () => {
    vi.mocked(jwtService.verifyAsync).mockResolvedValue({ sub: 'user-1', tokenVersion: 0 });
    vi.mocked(usersService.findById).mockResolvedValue({
      id: 'user-1',
      tokenVersion: 0,
    } as never);
    vi.mocked(usersService.toSafeUser).mockReturnValue({
      id: 'user-1',
      name: 'John',
      email: 'john@example.com',
    });
    const context = createContext({
      headers: {},
      cookies: { access_token: 'cookie.token' },
    });

    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(jwtService.verifyAsync).toHaveBeenCalledWith('cookie.token');
  });
});
