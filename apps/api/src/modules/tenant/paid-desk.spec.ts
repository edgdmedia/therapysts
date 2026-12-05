import 'reflect-metadata';
import { describe, expect, it, vi } from 'vitest';
import { TenantService } from './tenant.service';
import { assertWithinMonthlyLimit } from '../consult/booking-limits';
import { EntitlementError } from '../entitlements/entitlement.error';

/* Desk is paid (Dec 2026): Free is the profile alone; switching on booking starts the Starter trial once. */
const FREE = { subscriptionTier: 'FREE', subscriptionStatus: null, complimentaryUntil: null, complimentaryReason: null, legacyFreeDesk: false, trialStartedAt: null };

function setup(tenant: Record<string, unknown>, ownedTrials = 0) {
  const prisma: any = {
    tenant: {
      findUnique: vi.fn().mockResolvedValue(tenant),
      count: vi.fn().mockResolvedValue(ownedTrials),
      update: vi.fn().mockResolvedValue({}),
    },
  };
  return { prisma, service: new TenantService(prisma, {} as any) };
}

describe('switching on booking from a free profile', () => {
  it('starts the 14-day Starter trial, then opens the practice view', async () => {
    const { prisma, service } = setup(FREE);
    const result = await service.switchOnBooking(1n, 7n);
    const [trial, intent] = prisma.tenant.update.mock.calls.map((c: any) => c[0].data);
    expect(trial).toMatchObject({ subscriptionTier: 'STARTER', complimentaryReason: 'TRIAL' });
    expect(intent).toEqual({ onboardingIntent: 'PRACTICE' });
    expect(result.trialUntil).toBe(trial.complimentaryUntil.toISOString());
  });

  it('asks for a plan once the trial has been used, and changes nothing', async () => {
    const { prisma, service } = setup({ ...FREE, trialStartedAt: new Date('2026-11-01') });
    await expect(service.switchOnBooking(1n, 7n)).rejects.toBeInstanceOf(EntitlementError);
    const other = setup(FREE, 1);
    await expect(other.service.switchOnBooking(1n, 7n)).rejects.toThrow(/trial has been used/);
    expect(prisma.tenant.update).not.toHaveBeenCalled();
    expect(other.prisma.tenant.update).not.toHaveBeenCalled();
  });

  it('starts no trial for a practice that already has Desk', async () => {
    const { prisma, service } = setup({ ...FREE, subscriptionTier: 'PRO', subscriptionStatus: 'active' });
    expect((await service.switchOnBooking(1n, 7n)).trialUntil).toBeNull();
    expect(prisma.tenant.update.mock.calls.map((c: any) => c[0].data)).toEqual([{ onboardingIntent: 'PRACTICE' }]);
  });
});

describe('booking a practice without Desk', () => {
  it('is refused as "not taking bookings", not "fully booked"', async () => {
    const counter = { consultBooking: { count: vi.fn().mockResolvedValue(0) } };
    await expect(assertWithinMonthlyLimit(counter, 1n, FREE)).rejects.toMatchObject({
      status: 409,
      response: { code: 'NOT_TAKING_BOOKINGS' },
    });
  });

  it('still lets staff record a session that already happened', async () => {
    const counter = { consultBooking: { count: vi.fn() } };
    const now = new Date('2026-12-05T10:00:00Z');
    await expect(assertWithinMonthlyLimit(counter, 1n, FREE, { sessionStartsAt: new Date('2026-12-04T10:00:00Z'), now })).resolves.toBeUndefined();
  });
});
