import { describe, expect, it, vi } from 'vitest';
import { ConsentService } from './consent.service';
import { ConsentController } from './consent.controller';

/** The staff "Where your data is stored" consent is switched off: nothing shown, asked or recorded. */
describe('staff transfer consent, switched off', () => {
  const createMany = vi.fn();
  const prisma: any = { consent: { createMany, findMany: vi.fn(async () => []) }, tenant: { findUnique: vi.fn(async () => null) } };
  const consents = new ConsentService(prisma);

  it('has no notice, so signup and invites show nothing', async () => {
    expect(await consents.notice('staff')).toBeNull();
    expect(await new ConsentController(consents, prisma).notice({}, 'staff')).toEqual({ off: true });
  });

  it('lets signup through without it and records nothing', async () => {
    expect(() => consents.parse(undefined, ['transfer_staff'], 'staff', null)).not.toThrow();
    await consents.record({ subjectType: 'user', subjectId: 1n, tenantId: null, types: ['transfer_staff'], method: 'checkbox_signup', noticeFor: 'staff', practiceName: null });
    expect(createMany).not.toHaveBeenCalled();
  });

  it('never asks staff on sign-in', async () => {
    expect(await consents.staffPending(1n, 2n)).toBeNull();
  });

  it('still requires the client consents', () => {
    expect(() => consents.parse(undefined, ['health_client'], 'client', 'Calm Clinic')).toThrow();
  });
});
