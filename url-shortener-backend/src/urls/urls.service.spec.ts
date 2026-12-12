import { NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { IUrlsRepository } from './interfaces/urls-repository.interface.js';
import { UrlsService } from './urls.service.js';

function createRepositoryMock(): IUrlsRepository {
  return {
    create: vi.fn(),
    existsByShortCode: vi.fn(),
    findByUserIdPaginated: vi.fn(),
    findByIdAndUserId: vi.fn(),
    findByShortCode: vi.fn(),
    deleteByIdAndUserId: vi.fn(),
    incrementClicks: vi.fn(),
  };
}

describe('UrlsService', () => {
  let repository: IUrlsRepository;
  let service: UrlsService;

  beforeEach(() => {
    repository = createRepositoryMock();
    service = new UrlsService(repository);
  });

  describe('createShortUrl', () => {
    it('creates a URL associated with the owning user', async () => {
      vi.mocked(repository.create).mockResolvedValue({ id: 'url-1' } as never);

      const result = await service.createShortUrl('user-1', 'https://example.com');

      expect(result.id).toBe('url-1');
      const [callArgs] = vi.mocked(repository.create).mock.calls[0];
      expect(callArgs.userId).toBe('user-1');
      expect(callArgs.originalUrl).toBe('https://example.com');
      expect(callArgs.shortCode).toHaveLength(7);
    });

    it('retries with a new short code on a collision and eventually succeeds', async () => {
      vi.mocked(repository.create)
        .mockRejectedValueOnce({ code: 11000 })
        .mockResolvedValueOnce({ id: 'url-1' } as never);

      const result = await service.createShortUrl('user-1', 'https://example.com');

      expect(result.id).toBe('url-1');
      expect(repository.create).toHaveBeenCalledTimes(2);
      const [firstAttempt] = vi.mocked(repository.create).mock.calls[0];
      const [secondAttempt] = vi.mocked(repository.create).mock.calls[1];
      expect(firstAttempt.shortCode).not.toBe(secondAttempt.shortCode);
    });

    it('propagates non-collision errors immediately without retrying', async () => {
      vi.mocked(repository.create).mockRejectedValue(new Error('connection lost'));

      await expect(
        service.createShortUrl('user-1', 'https://example.com'),
      ).rejects.toThrow('connection lost');
      expect(repository.create).toHaveBeenCalledTimes(1);
    });
  });

  describe('getUserUrls', () => {
    it('delegates to the repository scoped to the requesting user', async () => {
      vi.mocked(repository.findByUserIdPaginated).mockResolvedValue({
        items: [],
        total: 0,
        page: 1,
        limit: 10,
        totalPages: 0,
      });

      await service.getUserUrls('user-1', 1, 10);

      expect(repository.findByUserIdPaginated).toHaveBeenCalledWith('user-1', 1, 10);
    });
  });

  describe('getUrlById', () => {
    it('returns the URL when it belongs to the requesting user', async () => {
      vi.mocked(repository.findByIdAndUserId).mockResolvedValue({ id: 'url-1' } as never);

      const result = await service.getUrlById('url-1', 'user-1');

      expect(result.id).toBe('url-1');
    });

    it('throws NotFoundException when the URL does not exist or belongs to another user', async () => {
      vi.mocked(repository.findByIdAndUserId).mockResolvedValue(null);

      await expect(service.getUrlById('url-1', 'user-2')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });

  describe('deleteUrl', () => {
    it('deletes the URL when owned by the requesting user', async () => {
      vi.mocked(repository.deleteByIdAndUserId).mockResolvedValue(true);

      await expect(service.deleteUrl('url-1', 'user-1')).resolves.toBeUndefined();
    });

    it('throws NotFoundException when another user tries to delete it', async () => {
      vi.mocked(repository.deleteByIdAndUserId).mockResolvedValue(false);

      await expect(service.deleteUrl('url-1', 'user-2')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });

  describe('redirectByShortCode', () => {
    it('returns the original URL and increments the click counter', async () => {
      vi.mocked(repository.findByShortCode).mockResolvedValue({
        id: 'url-1',
        originalUrl: 'https://example.com',
      } as never);

      const result = await service.redirectByShortCode('abc1234');

      expect(result).toBe('https://example.com');
      expect(repository.incrementClicks).toHaveBeenCalledWith('url-1');
    });

    it('throws NotFoundException for an unknown short code', async () => {
      vi.mocked(repository.findByShortCode).mockResolvedValue(null);

      await expect(service.redirectByShortCode('missing')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });
});
