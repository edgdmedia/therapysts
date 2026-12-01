import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { CalendarService } from './calendar.service';
import { decryptField, encryptField, isEncrypted, resetFieldEncryptionKey } from '../../common/field-encryption';

// A Google refresh token lets whoever holds it read and change the therapist's
// calendar, so it is stored encrypted like the clinical notes. These run with a
// real key and the real cipher.
const KEY = 'a'.repeat(64);

beforeAll(() => {
  process.env.FIELD_ENCRYPTION_KEY = KEY;
  resetFieldEncryptionKey();
});
afterAll(() => {
  delete process.env.FIELD_ENCRYPTION_KEY;
  resetFieldEncryptionKey();
});

function prismaWith(rows: Array<{ tenantId: bigint; profileId: bigint; googleRefreshToken: string | null }> = []) {
  return {
    token: { create: vi.fn().mockResolvedValue({}), deleteMany: vi.fn().mockResolvedValue({ count: 1 }) },
    tenant: { findUnique: vi.fn().mockResolvedValue({ subscriptionTier: 'STARTER', subscriptionStatus: 'active', complimentaryUntil: null }) },
    consultTherapistProfile: {
      findMany: vi.fn().mockResolvedValue(rows),
      update: vi.fn().mockResolvedValue({}),
      updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      findFirst: vi.fn(),
    },
  } as any;
}

describe('Google refresh tokens at rest', () => {
  it('are saved encrypted when a therapist connects', async () => {
    const prisma = prismaWith();
    const service = new CalendarService(prisma);
    (service as any).oauthClient = vi.fn().mockResolvedValue({
      generateAuthUrl: (o: any) => `https://accounts.google.com/o/oauth2/auth?state=${o.state}`,
      getToken: vi.fn().mockResolvedValue({ tokens: { refresh_token: 'rt-secret' } }),
    });
    const url = await service.generateAuthUrl('1', '9', '42');
    await service.handleCallback('code', decodeURIComponent(new URL(url).searchParams.get('state')!));

    const saved = prisma.consultTherapistProfile.updateMany.mock.calls[0][0].data.googleRefreshToken;
    expect(isEncrypted(saved)).toBe(true);
    expect(saved).not.toContain('rt-secret');
    expect(decryptField(saved)).toBe('rt-secret');
  });

  it('are decrypted before Google sees them', async () => {
    const service = new CalendarService(prismaWith());
    const client = await (service as any).oauthClient(encryptField('rt-secret'));
    expect(client.credentials.refresh_token).toBe('rt-secret');
  });

  it('a token saved before encryption still works, and is encrypted at start-up', async () => {
    const prisma = prismaWith([{ tenantId: 1n, profileId: 7n, googleRefreshToken: 'rt-old-plain' }]);
    const service = new CalendarService(prisma);
    expect((await (service as any).oauthClient('rt-old-plain')).credentials.refresh_token).toBe('rt-old-plain');

    await service.onModuleInit();
    const { where, data } = prisma.consultTherapistProfile.updateMany.mock.calls[0][0];
    expect(where).toEqual({ tenantId: 1n, profileId: 7n, googleRefreshToken: 'rt-old-plain' });
    expect(isEncrypted(data.googleRefreshToken)).toBe(true);
    expect(decryptField(data.googleRefreshToken)).toBe('rt-old-plain');
  });

  it('are revoked at Google in the clear on disconnect', async () => {
    const prisma = prismaWith();
    prisma.consultTherapistProfile.findFirst.mockResolvedValue({ googleRefreshToken: encryptField('rt-secret'), videoProvider: 'BUILT_IN' });
    const service = new CalendarService(prisma);
    const revokeToken = vi.fn().mockResolvedValue({});
    (service as any).oauthClient = vi.fn().mockResolvedValue({ revokeToken });
    await service.disconnect(1n, 9n);
    expect(revokeToken).toHaveBeenCalledWith('rt-secret');
  });
});
