import { describe, expect, it, vi } from 'vitest';
import { ConsultService } from './consult.service';

/* One login, a client at two practices: the combined list carries times, never notes, money or links. */
describe('all my sessions', () => {
  const tenant = (id: bigint, name: string) => ({ id, name, slug: name.toLowerCase(), logoUrl: null, isActive: true });
  const record = (id: bigint, tenantId: bigint, name: string, over = {}) => ({
    id, tenantId, role: 'CLIENT', status: 'active', emailVerified: true, createdAt: new Date('2026-10-01'), tenant: tenant(tenantId, name), ...over,
  });

  it('lists each practice with its upcoming times only, the current one marked', async () => {
    const service = Object.create(ConsultService.prototype) as ConsultService;
    const findMany = vi.fn().mockResolvedValue([record(1n, 10n, 'Calm'), record(2n, 20n, 'Hope'), record(3n, 30n, 'Closed', { tenant: { ...tenant(30n, 'Closed'), isActive: false } })]);
    Object.assign(service, { prisma: { profile: { findMany } } });
    service.getClientPortal = vi.fn(async (tenantId: bigint) => ({
      clientName: 'Ada',
      past: [],
      upcoming: tenantId === 10n
        ? [{ id: '5', serviceTitle: 'Therapy', therapistName: 'Dr Bello', startsAt: '2026-12-10T09:00:00.000Z', endsAt: '2026-12-10T10:00:00.000Z', status: 'CONFIRMED', manualPayment: { reference: 'X' }, icalToken: 't', recapSentAt: null }]
        : [],
    })) as any;

    const list = await service.getClientPortalEverywhere(7n, 2n);

    expect(findMany.mock.calls[0][0].where).toEqual({ userId: 7n, role: 'CLIENT' });
    expect(list.map((p) => p.name).sort()).toEqual(['Calm', 'Hope']);
    expect(list.find((p) => p.name === 'Hope')!.current).toBe(true);
    expect(list.find((p) => p.name === 'Calm')!.upcoming).toEqual([
      { id: '5', serviceTitle: 'Therapy', therapistName: 'Dr Bello', startsAt: '2026-12-10T09:00:00.000Z', endsAt: '2026-12-10T10:00:00.000Z', status: 'CONFIRMED' },
    ]);
  });
});
