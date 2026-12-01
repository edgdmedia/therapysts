import { describe, expect, it, vi } from 'vitest';
import { CalendarService } from './calendar.service';

// The privacy policy says disconnecting deletes the Google token; Google's
// review expects a user to be able to take the grant back from inside the app.
function make(row: { googleRefreshToken: string | null; videoProvider: string } | null, revoke = vi.fn().mockResolvedValue({})) {
  const prisma: any = {
    consultTherapistProfile: { findFirst: vi.fn().mockResolvedValue(row), updateMany: vi.fn().mockResolvedValue({ count: 1 }) },
  };
  const service = new CalendarService(prisma);
  vi.spyOn(service as any, 'oauthClient').mockResolvedValue({ revokeToken: revoke });
  return { service, prisma, revoke };
}

describe('disconnecting Google Calendar', () => {
  it('revokes the grant at Google, deletes the token and moves a Meet user back to Therapysts video', async () => {
    const { service, prisma, revoke } = make({ googleRefreshToken: 'rt-1', videoProvider: 'GOOGLE_MEET' });
    await expect(service.disconnect(1n, 13n)).resolves.toEqual({ disconnected: true });
    expect(revoke).toHaveBeenCalledWith('rt-1');
    expect(prisma.consultTherapistProfile.updateMany).toHaveBeenCalledWith({
      where: { tenantId: 1n, profileId: 13n },
      data: { googleRefreshToken: null, videoProvider: 'BUILT_IN' },
    });
  });

  it('still deletes the token when Google cannot revoke it (already revoked there)', async () => {
    const { service, prisma } = make({ googleRefreshToken: 'rt-1', videoProvider: 'BUILT_IN' }, vi.fn().mockRejectedValue(new Error('invalid_token')));
    await service.disconnect(1n, 13n);
    expect(prisma.consultTherapistProfile.updateMany).toHaveBeenCalledWith({
      where: { tenantId: 1n, profileId: 13n },
      data: { googleRefreshToken: null },
    });
  });

  it('does nothing when nothing is connected', async () => {
    const { service, prisma, revoke } = make({ googleRefreshToken: null, videoProvider: 'BUILT_IN' });
    await service.disconnect(1n, 13n);
    expect(revoke).not.toHaveBeenCalled();
    expect(prisma.consultTherapistProfile.updateMany).not.toHaveBeenCalled();
  });
});
