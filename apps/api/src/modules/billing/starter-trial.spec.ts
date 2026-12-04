import { describe, expect, it, vi } from 'vitest';
import { BadRequestException } from '@nestjs/common';
import { BillingService, TRIAL_DAYS } from './billing.service';
import { effectiveTier } from '../entitlements/entitlements';

/* Feedback #23: Starter free for 14 days, no card, once; then back to Free with the profile still working. */
const FREE = { subscriptionTier: 'FREE', subscriptionStatus: null, complimentaryUntil: null, complimentaryReason: null, trialStartedAt: null };

function setup(tenant: Record<string, unknown> | null = FREE, ownedTrials = 0) {
  const prisma: any = {
    tenant: { findUnique: vi.fn().mockResolvedValue(tenant), count: vi.fn().mockResolvedValue(ownedTrials), update: vi.fn().mockResolvedValue({}) },
  };
  return { service: new BillingService(prisma, {} as any, {} as any), prisma };
}

describe('the Starter trial', () => {
  const now = new Date('2026-12-04T12:00:00Z');

  it('gives Starter until 14 days from now, as a complimentary plan', async () => {
    const { service, prisma } = setup();
    const result = await service.startTrial(1n, 7n, now);
    const data = prisma.tenant.update.mock.calls[0][0].data;
    expect(TRIAL_DAYS).toBe(14);
    expect(data).toMatchObject({ subscriptionTier: 'STARTER', complimentaryReason: 'TRIAL', trialStartedAt: now });
    expect(data.complimentaryUntil.toISOString()).toBe('2026-12-18T12:00:00.000Z');
    expect(result.complimentaryUntil).toBe('2026-12-18T12:00:00.000Z');
    // The plan holds while it runs, and is Free the moment it ends.
    expect(effectiveTier({ ...FREE, ...data }, now)).toBe('STARTER');
    expect(effectiveTier({ ...FREE, ...data }, new Date('2026-12-18T12:00:01Z'))).toBe('FREE');
  });

  it('is once per practice, and once per owner across practices', async () => {
    await expect(setup({ ...FREE, trialStartedAt: new Date('2026-11-01') }).service.startTrial(1n, 7n, now)).rejects.toBeInstanceOf(BadRequestException);
    const owner = setup(FREE, 1);
    await expect(owner.service.startTrial(1n, 7n, now)).rejects.toThrow(/already been used/);
    expect(owner.prisma.tenant.count.mock.calls[0][0].where).toEqual({ trialStartedAt: { not: null }, profiles: { some: { userId: 7n, role: 'OWNER' } } });
    expect(owner.prisma.tenant.update).not.toHaveBeenCalled();
  });

  it('is not offered to a practice already paying', async () => {
    const { service, prisma } = setup({ ...FREE, subscriptionTier: 'PRO', subscriptionStatus: 'active' });
    await expect(service.startTrial(1n, 7n, now)).rejects.toThrow(/already on a paid plan/);
    expect(prisma.tenant.update).not.toHaveBeenCalled();
  });
});
