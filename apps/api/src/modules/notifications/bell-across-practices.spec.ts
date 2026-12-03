import { describe, expect, it, vi } from 'vitest';
import { NotificationService } from './notification.service';

/** Notifications from every practice (docs/plans/2026-12-03-all-practices-view.md, decision 7). */
function make(role = 'THERAPIST') {
  const prisma: any = {
    profile: {
      findUnique: vi.fn().mockResolvedValue({ id: 10n, userId: 7n, role, tenant: { name: 'Ada Practice' } }),
      findMany: vi.fn().mockResolvedValue([{ id: 20n, tenant: { name: 'Calm Clinic' } }]),
    },
    notification: {
      findMany: vi.fn().mockResolvedValue([
        { id: 1n, tenantId: 2n, profileId: 20n, link: '/dashboard/sessions/9', data: null },
        { id: 2n, tenantId: 1n, profileId: 10n, link: '/dashboard/sessions/8', data: null },
      ]),
      count: vi.fn().mockResolvedValue(2),
      updateMany: vi.fn().mockResolvedValue({ count: 1 }),
    },
    $transaction: (ops: Promise<unknown>[]) => Promise.all(ops),
  };
  const service = Object.create(NotificationService.prototype) as NotificationService;
  (service as any).prisma = prisma;
  return { prisma, service };
}

describe('the bell across practices', () => {
  it('lists notices from every practice I work at, each named, linking into its practice', async () => {
    const { prisma, service } = make();
    const { items } = await service.listForProfile(10n);
    expect(prisma.profile.findMany.mock.calls[0][0].where).toEqual(
      expect.objectContaining({ userId: 7n, role: { not: 'CLIENT' }, status: 'active', tenant: { isActive: true } }),
    );
    expect(prisma.notification.findMany.mock.calls[0][0].where.profileId).toEqual({ in: [10n, 20n] });
    expect(items[0]).toEqual(expect.objectContaining({ practice: { profileId: '20', name: 'Calm Clinic' }, link: '/dashboard/sessions/9?practice=20' }));
    expect(items[1]).toEqual(expect.objectContaining({ practice: { profileId: '10', name: 'Ada Practice' }, link: '/dashboard/sessions/8' }));
  });

  it('counts and marks read across my practices only', async () => {
    const { prisma, service } = make();
    await service.unreadCount(10n);
    await service.markRead(10n, 1n);
    expect(prisma.notification.count.mock.calls[0][0].where.profileId).toEqual({ in: [10n, 20n] });
    expect(prisma.notification.updateMany.mock.calls[0][0].where).toEqual(expect.objectContaining({ id: 1n, profileId: { in: [10n, 20n] } }));
  });

  it('keeps a client’s bell to their own profile', async () => {
    const { prisma, service } = make('CLIENT');
    const { items } = await service.listForProfile(10n);
    expect(prisma.profile.findMany).not.toHaveBeenCalled();
    expect(prisma.notification.findMany.mock.calls[0][0].where.profileId).toEqual({ in: [10n] });
    expect(items[0].practice).toBeNull();
  });
});
