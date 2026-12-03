import { describe, expect, it, vi } from 'vitest';
import { SessionDirectoryService } from './session-directory.service';

/** All practices (docs/plans/2026-12-03-all-practices-view.md): my own sessions everywhere. */
describe('my sessions in every practice', () => {
  const at = new Date('2026-12-07T09:00:00Z');
  function make() {
    const prisma: any = {
      profile: {
        findMany: vi.fn().mockResolvedValue([
          { id: 10n, tenantId: 1n, tenant: { name: 'Ada Practice' } },
          { id: 20n, tenantId: 2n, tenant: { name: 'Calm Clinic' } },
        ]),
        findFirst: vi.fn().mockResolvedValue(null),
      },
      consultBooking: {
        findMany: vi.fn().mockResolvedValue([
          {
            id: 900n, tenantId: 2n, status: 'CONFIRMED', paymentMethod: 'PAYSTACK', amountKobo: 500000n, createdByProfileId: null,
            client: { id: 40n, firstName: 'Bola', lastName: 'A.' },
            service: { id: 3n, title: 'Individual therapy', durationMinutes: 50 },
            availability: { startsAt: at, endsAt: new Date(at.getTime() + 50 * 60_000), providerProfileId: 20n, channel: 'VIDEO', therapist: { profile: { firstName: 'Ada', lastName: 'Obi' } } },
          },
        ]),
      },
    };
    return { prisma, service: new SessionDirectoryService(prisma, {} as any) };
  }

  it('lists only my own sessions, in my active practices, each with its practice', async () => {
    const { prisma, service } = make();
    const rows = await service.listMySessions(7n, { status: 'upcoming', search: 'bola' });
    expect(prisma.profile.findMany.mock.calls[0][0].where).toEqual({ userId: 7n, status: 'active', tenant: { isActive: true } });
    const where = prisma.consultBooking.findMany.mock.calls[0][0].where;
    expect(where.tenantId).toEqual({ in: [1n, 2n] });
    expect(where.availability.providerProfileId).toEqual({ in: [10n, 20n] });
    expect(where.status).toEqual({ not: 'CANCELLED' });
    expect(where.OR).toBeDefined();
    expect(rows).toEqual([
      expect.objectContaining({ id: '900', client: { id: '40', name: 'Bola A.' }, practice: { profileId: '20', name: 'Calm Clinic' } }),
    ]);
  });

  it('is empty for someone with no active practice', async () => {
    const { prisma, service } = make();
    prisma.profile.findMany.mockResolvedValue([]);
    expect(await service.listMySessions(7n)).toEqual([]);
    expect(prisma.consultBooking.findMany).not.toHaveBeenCalled();
  });
});
