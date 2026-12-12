import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { URLS_REPOSITORY } from './interfaces/urls-repository.interface.js';
import type {
  IUrlsRepository,
  PaginatedResult,
} from './interfaces/urls-repository.interface.js';
import type { IUrlsService } from './interfaces/urls-service.interface.js';
import type { UrlDocument } from './schemas/url.schema.js';
import { generateShortCode } from './utils/short-code.util.js';

const MAX_SHORT_CODE_ATTEMPTS = 5;

interface MongoDuplicateKeyError {
  code: number;
}

function isDuplicateKeyError(error: unknown): error is MongoDuplicateKeyError {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as MongoDuplicateKeyError).code === 11000
  );
}

@Injectable()
export class UrlsService implements IUrlsService {
  constructor(
    @Inject(URLS_REPOSITORY) private readonly urlsRepository: IUrlsRepository,
  ) {}

  async createShortUrl(userId: string, originalUrl: string): Promise<UrlDocument> {
    for (let attempt = 0; attempt < MAX_SHORT_CODE_ATTEMPTS; attempt++) {
      const shortCode = generateShortCode();
      try {
        return await this.urlsRepository.create({ originalUrl, shortCode, userId });
      } catch (error) {
        if (!isDuplicateKeyError(error) || attempt === MAX_SHORT_CODE_ATTEMPTS - 1) {
          throw error;
        }
      }
    }

    throw new Error('Failed to generate a unique short code');
  }

  async getUserUrls(
    userId: string,
    page: number,
    limit: number,
  ): Promise<PaginatedResult<UrlDocument>> {
    return this.urlsRepository.findByUserIdPaginated(userId, page, limit);
  }

  async getUrlById(id: string, userId: string): Promise<UrlDocument> {
    const url = await this.urlsRepository.findByIdAndUserId(id, userId);
    if (!url) {
      throw new NotFoundException('URL not found');
    }
    return url;
  }

  async deleteUrl(id: string, userId: string): Promise<void> {
    const deleted = await this.urlsRepository.deleteByIdAndUserId(id, userId);
    if (!deleted) {
      throw new NotFoundException('URL not found');
    }
  }

  async redirectByShortCode(shortCode: string): Promise<string> {
    const url = await this.urlsRepository.findByShortCode(shortCode);
    if (!url) {
      throw new NotFoundException('Short URL not found');
    }

    await this.urlsRepository.incrementClicks(url.id);
    return url.originalUrl;
  }
}
