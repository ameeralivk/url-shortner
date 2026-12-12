import type { UrlDocument } from '../schemas/url.schema.js';

export const URLS_REPOSITORY = Symbol('URLS_REPOSITORY');

export interface CreateUrlData {
  originalUrl: string;
  shortCode: string;
  userId: string;
}

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface IUrlsRepository {
  create(data: CreateUrlData): Promise<UrlDocument>;
  existsByShortCode(shortCode: string): Promise<boolean>;
  findByUserIdPaginated(
    userId: string,
    page: number,
    limit: number,
  ): Promise<PaginatedResult<UrlDocument>>;
  findByIdAndUserId(id: string, userId: string): Promise<UrlDocument | null>;
  findByShortCode(shortCode: string): Promise<UrlDocument | null>;
  deleteByIdAndUserId(id: string, userId: string): Promise<boolean>;
  incrementClicks(id: string): Promise<void>;
}
