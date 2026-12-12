import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Post,
  Query,
  Req,
  Res,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { CurrentUser } from '../common/decorators/current-user.decorator.js';
import { Public } from '../common/decorators/public.decorator.js';
import type { ControllerResponse } from '../common/interfaces/api-response.interface.js';
import { CreateUrlDto } from './dto/create-url.dto.js';
import { PaginationQueryDto } from './dto/pagination-query.dto.js';
import { URLS_SERVICE } from './interfaces/urls-service.interface.js';
import type { IUrlsService } from './interfaces/urls-service.interface.js';
import type { UrlDocument } from './schemas/url.schema.js';

interface UrlResponseDto {
  id: string;
  originalUrl: string;
  shortCode: string;
  shortUrl: string;
  clicks: number;
  createdAt: Date;
}

function toUrlResponseDto(url: UrlDocument, baseUrl: string): UrlResponseDto {
  return {
    id: url.id,
    originalUrl: url.originalUrl,
    shortCode: url.shortCode,
    shortUrl: `${baseUrl}/${url.shortCode}`,
    clicks: url.clicks,
    createdAt: url.createdAt as unknown as Date,
  };
}

function getBaseUrl(req: Request): string {
  return `${req.protocol}://${req.get('host')}`;
}

@Controller('urls')
export class UrlsController {
  constructor(@Inject(URLS_SERVICE) private readonly urlsService: IUrlsService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async create(
    @Body() dto: CreateUrlDto,
    @CurrentUser('id') userId: string,
    @Req() req: Request,
  ): Promise<ControllerResponse<UrlResponseDto>> {
    const url = await this.urlsService.createShortUrl(userId, dto.originalUrl);

    return {
      message: 'URL created successfully',
      data: toUrlResponseDto(url, getBaseUrl(req)),
    };
  }

  @Get()
  async findAll(
    @Query() query: PaginationQueryDto,
    @CurrentUser('id') userId: string,
    @Req() req: Request,
  ): Promise<
    ControllerResponse<{
      items: UrlResponseDto[];
      total: number;
      page: number;
      limit: number;
      totalPages: number;
    }>
  > {
    const result = await this.urlsService.getUserUrls(userId, query.page, query.limit);
    const baseUrl = getBaseUrl(req);

    return {
      message: 'URLs retrieved successfully',
      data: {
        ...result,
        items: result.items.map((url) => toUrlResponseDto(url, baseUrl)),
      },
    };
  }

  @Public()
  @Get('redirect/:shortCode')
  async redirect(
    @Param('shortCode') shortCode: string,
    @Res() res: Response,
  ): Promise<void> {
    const originalUrl = await this.urlsService.redirectByShortCode(shortCode);
    res.redirect(HttpStatus.FOUND, originalUrl);
  }

  @Get(':id')
  async findOne(
    @Param('id') id: string,
    @CurrentUser('id') userId: string,
    @Req() req: Request,
  ): Promise<ControllerResponse<UrlResponseDto>> {
    const url = await this.urlsService.getUrlById(id, userId);

    return {
      message: 'URL retrieved successfully',
      data: toUrlResponseDto(url, getBaseUrl(req)),
    };
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  async remove(
    @Param('id') id: string,
    @CurrentUser('id') userId: string,
  ): Promise<ControllerResponse<null>> {
    await this.urlsService.deleteUrl(id, userId);

    return {
      message: 'URL deleted successfully',
      data: null,
    };
  }
}
