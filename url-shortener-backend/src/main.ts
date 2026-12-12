import { HttpStatus, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import cookieParser from 'cookie-parser';
import type { Request, Response } from 'express';
import { AppModule } from './app.module.js';
import { AllExceptionsFilter } from './common/filters/http-exception.filter.js';
import { ResponseInterceptor } from './common/interceptors/response.interceptor.js';
import { URLS_SERVICE } from './urls/interfaces/urls-service.interface.js';
import type { IUrlsService } from './urls/interfaces/urls-service.interface.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const configService = app.get(ConfigService);

  app.use(cookieParser());

  app.enableCors({
    origin: configService.getOrThrow<string>('config.frontendUrl'),
    credentials: true,
  });

  app.setGlobalPrefix('api');

  const urlsService = app.get<IUrlsService>(URLS_SERVICE);
  app.getHttpAdapter().get('/:shortCode', (req: Request, res: Response) => {
    const { shortCode } = req.params;
    urlsService
      .redirectByShortCode(Array.isArray(shortCode) ? shortCode[0] : shortCode)
      .then((originalUrl) => res.redirect(HttpStatus.FOUND, originalUrl))
      .catch(() =>
        res.status(HttpStatus.NOT_FOUND).json({
          success: false,
          message: 'Short URL not found',
          statusCode: HttpStatus.NOT_FOUND,
        }),
      );
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  app.useGlobalInterceptors(new ResponseInterceptor());
  app.useGlobalFilters(new AllExceptionsFilter());

  await app.listen(configService.getOrThrow<number>('config.port'));
}

await bootstrap();
