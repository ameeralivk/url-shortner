import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { describe, expect, it } from 'vitest';
import { CreateUrlDto } from './create-url.dto.js';

describe('CreateUrlDto', () => {
  it('accepts a valid http(s) URL', async () => {
    const dto = plainToInstance(CreateUrlDto, { originalUrl: 'https://www.google.com' });

    const errors = await validate(dto);

    expect(errors).toHaveLength(0);
  });

  it.each(['not-a-url', 'ftp://example.com', '', 'javascript:alert(1)'])(
    'rejects an invalid URL: %s',
    async (originalUrl) => {
      const dto = plainToInstance(CreateUrlDto, { originalUrl });

      const errors = await validate(dto);

      expect(errors.length).toBeGreaterThan(0);
    },
  );
});
