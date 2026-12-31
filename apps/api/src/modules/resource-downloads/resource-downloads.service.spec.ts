import { BadRequestException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { NAME_MAX, ResourceDownloadsService } from './resource-downloads.service';

const valid = { name: ' Ada  ', email: ' Ada@Example.com ', source: 'close-your-year-well' };

function setup() {
  const prisma: any = { resourceDownload: { create: vi.fn().mockResolvedValue({ id: 1n }) } };
  return { service: new ResourceDownloadsService(prisma), create: prisma.resourceDownload.create };
}

describe('resource downloads', () => {
  it('stores the trimmed name, lowercased email, source and consent', async () => {
    const { service, create } = setup();
    await expect(service.submit({ ...valid, marketingConsent: true })).resolves.toEqual({ received: true });
    expect(create).toHaveBeenCalledWith({ data: { name: 'Ada', email: 'ada@example.com', marketingConsent: true, source: 'close-your-year-well' } });
  });

  it('records no consent unless it is exactly true', async () => {
    for (const marketingConsent of [undefined, false, 'false', 'true', 1]) {
      const { service, create } = setup();
      await service.submit({ ...valid, marketingConsent });
      expect(create.mock.calls[0][0].data.marketingConsent).toBe(false);
    }
  });

  it('refuses a bad name, email or source and stores nothing', async () => {
    const { service, create } = setup();
    for (const bad of [{ name: ' ' }, { name: 'x'.repeat(NAME_MAX + 1) }, { name: {} }, { email: 'ada' }, { email: `${'a'.repeat(250)}@example.com` }, { source: 'other' }, { source: undefined }]) {
      await expect(service.submit({ ...valid, ...bad })).rejects.toBeInstanceOf(BadRequestException);
    }
    expect(create).not.toHaveBeenCalled();
  });

  it('accepts a filled honeypot silently and stores nothing', async () => {
    const { service, create } = setup();
    await expect(service.submit({ ...valid, website: 'http://spam.example' })).resolves.toEqual({ received: true });
    expect(create).not.toHaveBeenCalled();
  });
});
