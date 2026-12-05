import { BadRequestException, NotFoundException } from '@nestjs/common';
import { onFreePlan, PLAN_SELECT } from '../entitlements/entitlements';

/** Feedback #23: Starter free for 14 days, no card. */
export const TRIAL_DAYS = 14;

/**
 * Tenant fields that put a practice on the trial. It is a complimentary plan,
 * so entitlements, the reminder emails and the move back to Free when it ends
 * (expireComplimentary) are the ones invite codes already use.
 */
export function starterTrialFields(now: Date = new Date()) {
  return {
    subscriptionTier: 'STARTER',
    complimentaryReason: 'TRIAL' as const,
    complimentaryUntil: new Date(now.getTime() + TRIAL_DAYS * 24 * 60 * 60 * 1000),
    trialStartedAt: now,
    subscriptionLapsedAt: null,
    downgradeAt: null,
  };
}

type TrialPrisma = {
  tenant: {
    findUnique: (args: any) => Promise<any>;
    count: (args: any) => Promise<number>;
    update: (args: any) => Promise<unknown>;
  };
};

/** Whether this person has already had a trial on any practice they own. */
export async function ownerHadTrial(prisma: Pick<TrialPrisma, 'tenant'>, userId: bigint): Promise<boolean> {
  return (await prisma.tenant.count({ where: { trialStartedAt: { not: null }, profiles: { some: { userId, role: 'OWNER' } } } })) > 0;
}

/**
 * Starts the trial: once per practice, and once per owner, so a new practice
 * does not mean a new trial. Refused on a paid plan.
 */
export async function startStarterTrial(prisma: TrialPrisma, tenantId: bigint, userId: bigint, now: Date = new Date()) {
  const tenant = await prisma.tenant.findUnique({ where: { id: tenantId }, select: { ...PLAN_SELECT, trialStartedAt: true } });
  if (!tenant) throw new NotFoundException('Practice tenant not found');
  if (!onFreePlan(tenant, now)) throw new BadRequestException('Your practice is already on a paid plan.');
  if (tenant.trialStartedAt || (await ownerHadTrial(prisma, userId))) {
    throw new BadRequestException('The free Starter trial has already been used. Subscribe to keep Starter.');
  }
  const data = starterTrialFields(now);
  await prisma.tenant.update({ where: { id: tenantId }, data });
  return { subscriptionTier: 'STARTER' as const, complimentaryUntil: data.complimentaryUntil.toISOString() };
}
