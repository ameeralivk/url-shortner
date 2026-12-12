import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { parseDurationToMs } from '../common/utils/duration.util.js';
import { UsersModule } from '../users/users.module.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { JwtAuthGuard } from './guards/jwt-auth.guard.js';
import { AUTH_SERVICE } from './interfaces/auth-service.interface.js';

@Module({
  imports: [
    UsersModule,
    JwtModule.registerAsync({
      global: true,
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        secret: configService.getOrThrow<string>('config.jwtSecret'),
        signOptions: {
          expiresIn: Math.floor(
            parseDurationToMs(configService.getOrThrow<string>('config.jwtExpiresIn')) /
              1000,
          ),
        },
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [
    { provide: AUTH_SERVICE, useClass: AuthService },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
  ],
  exports: [AUTH_SERVICE],
})
export class AuthModule {}
