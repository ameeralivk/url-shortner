import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { URLS_REPOSITORY } from './interfaces/urls-repository.interface.js';
import { URLS_SERVICE } from './interfaces/urls-service.interface.js';
import { Url, UrlSchema } from './schemas/url.schema.js';
import { UrlsController } from './urls.controller.js';
import { UrlsRepository } from './urls.repository.js';
import { UrlsService } from './urls.service.js';

@Module({
  imports: [MongooseModule.forFeature([{ name: Url.name, schema: UrlSchema }])],
  controllers: [UrlsController],
  providers: [
    { provide: URLS_REPOSITORY, useClass: UrlsRepository },
    { provide: URLS_SERVICE, useClass: UrlsService },
  ],
  exports: [URLS_SERVICE],
})
export class UrlsModule {}
