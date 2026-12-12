import { Inject, Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { USERS_SERVICE } from '../users/interfaces/users-service.interface.js';
import type { IUsersService } from '../users/interfaces/users-service.interface.js';
import type {
  AuthResult,
  IAuthService,
  RegisterInput,
} from './interfaces/auth-service.interface.js';
import type { JwtPayload } from './interfaces/jwt-payload.interface.js';

@Injectable()
export class AuthService implements IAuthService {
  constructor(
    @Inject(USERS_SERVICE) private readonly usersService: IUsersService,
    private readonly jwtService: JwtService,
  ) {}

  async register(input: RegisterInput): Promise<AuthResult> {
    const user = await this.usersService.register(input);
    return this.buildAuthResult(user.id, user.tokenVersion, this.usersService.toSafeUser(user));
  }

  async login(email: string, password: string): Promise<AuthResult> {
    const user = await this.usersService.validateCredentials(email, password);
    if (!user) {
      throw new UnauthorizedException('Invalid email or password');
    }

    return this.buildAuthResult(user.id, user.tokenVersion, this.usersService.toSafeUser(user));
  }

  async logout(userId: string): Promise<void> {
    await this.usersService.invalidateTokens(userId);
  }

  async getProfile(userId: string) {
    const user = await this.usersService.findById(userId);
    if (!user) {
      throw new NotFoundException('User not found');
    }
    return this.usersService.toSafeUser(user);
  }

  private async buildAuthResult(
    userId: string,
    tokenVersion: number,
    user: AuthResult['user'],
  ): Promise<AuthResult> {
    const payload: JwtPayload = { sub: userId, tokenVersion };
    const accessToken = await this.jwtService.signAsync(payload);
    return { accessToken, user };
  }
}
