import { HttpStatus, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { ExpressAdapter } from '@nestjs/platform-express';
import express from 'express';
import type { Express } from 'express';
import cookieParser from 'cookie-parser';
import { AppModule } from './app.module.js';
import { AllExceptionsFilter } from './common/filters/http-exception.filter.js';
import { ResponseInterceptor } from './common/interceptors/response.interceptor.js';
import { URLS_SERVICE } from './urls/interfaces/urls-service.interface.js';
import type { IUrlsService } from './urls/interfaces/urls-service.interface.js';

const server: Express = express();

async function createApp(expressInstance: Express) {
  const app = await NestFactory.create(
    AppModule,
    new ExpressAdapter(expressInstance),
  );
  const configService = app.get(ConfigService);

  app.use(cookieParser());

  app.enableCors({
    origin: configService.getOrThrow<string>('config.frontendUrl'),
    methods: 'GET,HEAD,PUT,PATCH,POST,DELETE,OPTIONS',
    credentials: true,
  });

  app.setGlobalPrefix('api');

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  app.useGlobalInterceptors(new ResponseInterceptor());
  app.useGlobalFilters(new AllExceptionsFilter());

  await app.init();

  const urlsService = app.get<IUrlsService>(URLS_SERVICE);
  server.get('/:shortCode', (req, res) => {
    const { shortCode } = req.params;
    const code = Array.isArray(shortCode) ? shortCode[0] : shortCode;

    if (code === 'favicon.ico') {
      res.status(HttpStatus.NO_CONTENT).end();
      return;
    }

    urlsService
      .redirectByShortCode(code)
      .then((originalUrl) => res.redirect(HttpStatus.FOUND, originalUrl))
      .catch(() =>
        res.status(HttpStatus.NOT_FOUND).json({
          success: false,
          message: 'Short URL not found',
          statusCode: HttpStatus.NOT_FOUND,
        }),
      );
  });

  if (!process.env.VERCEL) {
    await app.listen(configService.getOrThrow<number>('config.port'));
  }
}

await createApp(server);

export default server;