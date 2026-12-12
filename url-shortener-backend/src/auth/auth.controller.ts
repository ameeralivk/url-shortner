// import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Inject,
  Post,
  Get,
  Res,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Throttle } from '@nestjs/throttler';
import type { CookieOptions, Response } from 'express';
import { CurrentUser } from '../common/decorators/current-user.decorator.js';
import { Public } from '../common/decorators/public.decorator.js';
import type { AuthenticatedUser } from '../common/interfaces/authenticated-user.interface.js';
import type { ControllerResponse } from '../common/interfaces/api-response.interface.js';
import { parseDurationToMs } from '../common/utils/duration.util.js';
import { ACCESS_TOKEN_COOKIE } from './constants.js';
import { LoginDto } from './dto/login.dto.js';
import { RegisterDto } from './dto/register.dto.js';
import { AUTH_SERVICE } from './interfaces/auth-service.interface.js';
import type { AuthResult, IAuthService } from './interfaces/auth-service.interface.js';

const AUTH_THROTTLE = { default: { limit: 5, ttl: 60_000 } };

@Controller('auth')
export class AuthController {
  constructor(
    @Inject(AUTH_SERVICE) private readonly authService: IAuthService,
    private readonly configService: ConfigService,
  ) {}

  @Public()
  @Throttle(AUTH_THROTTLE)
  @Post('register')
  @HttpCode(HttpStatus.CREATED)
  async register(
    @Body() dto: RegisterDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<ControllerResponse<{ user: AuthenticatedUser; accessToken: string }>> {
    const result = await this.authService.register(dto);
    this.setAuthCookie(res, result);

    return {
      message: 'User registered successfully',
      data: result,
    };
  }

  @Public()
  @Throttle(AUTH_THROTTLE)
  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(
    @Body() dto: LoginDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<ControllerResponse<{ user: AuthenticatedUser; accessToken: string }>> {
    const result = await this.authService.login(dto.email, dto.password);
    this.setAuthCookie(res, result);

    return {
      message: 'Login successful',
      data: result,
    };
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  async logout(
    @CurrentUser('id') userId: string,
    @Res({ passthrough: true }) res: Response,
  ): Promise<ControllerResponse<null>> {
    await this.authService.logout(userId);
    res.clearCookie(ACCESS_TOKEN_COOKIE, this.getCookieOptions());

    return {
      message: 'Logged out successfully',
      data: null,
    };
  }

  @Get('me')
  async me(
    @CurrentUser('id') userId: string,
  ): Promise<ControllerResponse<AuthenticatedUser>> {
    const user = await this.authService.getProfile(userId);

    return {
      message: 'Current user retrieved successfully',
      data: user,
    };
  }

  private getCookieOptions(): CookieOptions {
    const isProduction =
      this.configService.get<string>('config.nodeEnv') === 'production' ||
      Boolean(process.env.VERCEL);

    return {
      httpOnly: true,
      secure: isProduction,
      sameSite: isProduction ? 'none' : 'lax',
      path: '/',
    };
  }

  private setAuthCookie(res: Response, result: AuthResult): void {
    const jwtExpiresIn = this.configService.getOrThrow<string>('config.jwtExpiresIn');
    res.cookie(ACCESS_TOKEN_COOKIE, result.accessToken, {
      ...this.getCookieOptions(),
      maxAge: parseDurationToMs(jwtExpiresIn),
    });
  }
}