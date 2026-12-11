import { describe, expect, it, vi } from 'vitest';
import { BadRequestException, ServiceUnavailableException } from '@nestjs/common';
import { TenantService } from './tenant.service';

/** The first eight bytes of a PNG, which is all the sniffer reads. */
const PNG = 'data:image/png;base64,iVBORw0KGgo=';

function setup(options: { configured?: boolean; current?: string | null } = {}) {
  const prisma: any = {
    tenant: {
      findUnique: vi.fn().mockResolvedValue({ id: 27n, homeHeroImageUrl: options.current ?? null }),
      update: vi.fn().mockImplementation(({ data }: any) => Promise.resolve({ id: 27n, ...data })),
    },
    consultTherapistProfile: { findMany: vi.fn().mockResolvedValue([]) },
  };
  const storage: any = {
    configured: vi.fn().mockReturnValue(options.configured ?? true),
    put: vi.fn().mockResolvedValue(undefined),
    remove: vi.fn().mockResolvedValue(undefined),
    publicUrl: (key: string) => `https://media.example.com/${key}`,
  };
  const service = new TenantService(prisma, { sendEmail: vi.fn() } as any, undefined, undefined, undefined, storage);
  return { prisma, storage, service };
}

describe('the homepage hero photo', () => {
  it('stores the uploaded bytes and saves the address they are served at', async () => {
    const { prisma, storage, service } = setup();
    await service.setHomeHeroPhoto(27n, PNG);

    const key = storage.put.mock.calls[0][1] as string;
    expect(key).toMatch(/^tenants\/27\/hero-[0-9a-f]{16}\.png$/);
    expect(storage.put.mock.calls[0][0]).toBe('public');
    expect(storage.put.mock.calls[0][3]).toMatchObject({ contentType: 'image/png' });
    expect(prisma.tenant.update.mock.calls[0][0].data.homeHeroImageUrl).toBe(`https://media.example.com/${key}`);
  });

  it('rejects anything that is not a real JPEG, PNG or WebP', async () => {
    const { storage, service } = setup();
    await expect(service.setHomeHeroPhoto(27n, 'data:text/html;base64,PHNjcmlwdD4=')).rejects.toBeInstanceOf(BadRequestException);
    await expect(service.setHomeHeroPhoto(27n, 'https://cdn.example.com/hero.jpg')).rejects.toBeInstanceOf(BadRequestException);
    expect(storage.put).not.toHaveBeenCalled();
  });

  it('says so plainly when photo storage is not set up', async () => {
    const { service } = setup({ configured: false });
    await expect(service.setHomeHeroPhoto(27n, PNG)).rejects.toBeInstanceOf(ServiceUnavailableException);
  });

  it('removes the file it stored when the photo is replaced or cleared', async () => {
    const old = 'https://media.example.com/tenants/27/hero-old.png';
    const { storage, service } = setup({ current: old });

    await service.setHomeHeroPhoto(27n, PNG);
    expect(storage.remove).toHaveBeenCalledWith('public', 'tenants/27/hero-old.png');

    storage.remove.mockClear();
    await service.removeHomeHeroPhoto(27n);
    expect(storage.remove).toHaveBeenCalledWith('public', 'tenants/27/hero-old.png');
  });

  it('never deletes an address the practice pasted from elsewhere', async () => {
    const { prisma, storage, service } = setup({ current: 'https://cdn.example.com/hero.jpg' });
    await service.removeHomeHeroPhoto(27n);
    expect(prisma.tenant.update.mock.calls[0][0].data.homeHeroImageUrl).toBeNull();
    expect(storage.remove).not.toHaveBeenCalled();
  });
});
