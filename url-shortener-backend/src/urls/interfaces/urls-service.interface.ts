import type { PaginatedResult } from './urls-repository.interface.js';
import type { UrlDocument } from '../schemas/url.schema.js';

export const URLS_SERVICE = Symbol('URLS_SERVICE');

export interface IUrlsService {
  createShortUrl(userId: string, originalUrl: string): Promise<UrlDocument>;
  getUserUrls(
    userId: string,
    page: number,
    limit: number,
  ): Promise<PaginatedResult<UrlDocument>>;
  getUrlById(id: string, userId: string): Promise<UrlDocument>;
  deleteUrl(id: string, userId: string): Promise<void>;
  redirectByShortCode(shortCode: string): Promise<string>;
}
