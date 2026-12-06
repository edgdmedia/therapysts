import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ForbiddenException, NotFoundException, BadRequestException } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { PracticeClosureService, CLOSURE_GRACE_DAYS } from './practice-closure.service';
import { PaystackService } from '../billing/paystack.service';

const DAY = 24 * 60 * 60 * 1000;

function makePrisma() {
  const order: string[] = [];
  const del = (name: string) =>
    vi.fn(async () => {
      order.push(name);
      return { count: 1 };
    });

  const tx: any = {
    tenant: { update: vi.fn(), delete: vi.fn(async () => order.push('tenant')) },
    profile: {
      findMany: vi.fn().mockResolvedValue([{ id: 5n, userId: 42n }]),
      count: vi.fn().mockResolvedValue(0),
      deleteMany: del('profiles'),
    },
    user: { delete: vi.fn(async () => order.push('users')) },
    token: { deleteMany: del('sessions') },
    clinicalNote: { deleteMany: del('clinicalNotes') },
    journalSharedEntry: { deleteMany: del('journalSharedEntries') },
    journalLinkRequest: { deleteMany: del('journalLinkRequests') },
    journalLink: { deleteMany: del('journalLinks') },
    universalFormSubmission: { deleteMany: del('formSubmissions') },
    universalForm: { deleteMany: del('forms') },
    consultBooking: { deleteMany: del('bookings') },
    consultAvailability: { deleteMany: del('availability') },
    consultService: { deleteMany: del('services') },
    discountCode: { deleteMany: del('discountCodes') },
    consultPendingInvite: { deleteMany: del('pendingInvites') },
    bankSubaccount: { deleteMany: del('bankSubaccounts') },
    notificationDispatch: { deleteMany: del('notificationDispatches'), updateMany: vi.fn(async () => ({ count: 0 })) },
    notification: { deleteMany: del('notifications') },
    notificationPreference: { deleteMany: del('notificationPreferences') },
    emailLog: { deleteMany: del('emailLogs') },
    webPushSubscription: { deleteMany: del('pushSubscriptions') },
    consultTherapistProfile: { deleteMany: del('therapistProfiles') },
  };

  const prisma: any = {
    profile: { findFirst: vi.fn() },
    tenant: { findUnique: vi.fn() },
    $transaction: vi.fn(async (cb: any) => cb(tx)),
  };
  return { prisma, tx, order };
}

describe('PracticeClosureService.requestClosure', () => {
  let prisma: any, tx: any, service: PracticeClosureService;

  beforeEach(() => {
    ({ prisma, tx } = makePrisma());
    service = new PracticeClosureService(prisma, new PaystackService());
    prisma.profile.findFirst.mockResolvedValue({ role: 'OWNER' });
    prisma.tenant.findUnique.mockResolvedValue({ slug: 'dr-smith', closureRequestedAt: null });
  });

  it('closes the practice for the owner', async () => {
    const result = await service.requestClosure(1n, 9n, 'dr-smith');
    expect(tx.tenant.update.mock.calls[0][0].data).toMatchObject({
      isActive: false,
      closureRequestedBy: 9n,
    });
    expect(new Date(result.purgeableFrom).getTime() - new Date(result.closureRequestedAt).getTime())
      .toBe(CLOSURE_GRACE_DAYS * DAY);
  });

  // Closing ends everyone's access, so it is not an admin-level action.
  it('refuses an admin', async () => {
    prisma.profile.findFirst.mockResolvedValue({ role: 'ADMIN' });
    await expect(service.requestClosure(1n, 9n, 'dr-smith')).rejects.toThrow(ForbiddenException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('refuses a therapist', async () => {
    prisma.profile.findFirst.mockResolvedValue({ role: 'THERAPIST' });
    await expect(service.requestClosure(1n, 9n, 'dr-smith')).rejects.toThrow(ForbiddenException);
  });

  it('scopes the actor lookup to the tenant being closed', async () => {
    await service.requestClosure(7n, 9n, 'dr-smith');
    expect(prisma.profile.findFirst.mock.calls[0][0].where).toMatchObject({ id: 9n, tenantId: 7n });
  });

  describe('confirmation', () => {
    it('requires the slug to be typed', async () => {
      await expect(service.requestClosure(1n, 9n, 'wrong')).rejects.toThrow(BadRequestException);
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('rejects a missing confirmation', async () => {
      await expect(service.requestClosure(1n, 9n, undefined as any)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('accepts surrounding whitespace and different case', async () => {
      await expect(service.requestClosure(1n, 9n, '  DR-Smith  ')).resolves.toBeDefined();
    });
  });

  it('revokes every session in the practice', async () => {
    await service.requestClosure(1n, 9n, 'dr-smith');
    expect(tx.token.deleteMany).toHaveBeenCalledWith({ where: { userId: { in: [42n] } } });
  });

  it("cancels the practice's pending free-plan reminders", async () => {
    await service.requestClosure(1n, 9n, 'dr-smith');
    expect(tx.notificationDispatch.updateMany).toHaveBeenCalledWith({
      where: { tenantId: 1n, status: 'PENDING', dedupeKey: { startsWith: 'complimentary:1:' } },
      data: { status: 'CANCELLED' },
    });
  });

  it('deletes nothing — closure is reversible until the purge', async () => {
    await service.requestClosure(1n, 9n, 'dr-smith');
    expect(tx.profile.deleteMany).not.toHaveBeenCalled();
    expect(tx.clinicalNote.deleteMany).not.toHaveBeenCalled();
    expect(tx.tenant.delete).not.toHaveBeenCalled();
  });

  it('cannot be requested twice', async () => {
    prisma.tenant.findUnique.mockResolvedValue({
      slug: 'dr-smith',
      closureRequestedAt: new Date(),
    });
    await expect(service.requestClosure(1n, 9n, 'dr-smith')).rejects.toThrow(BadRequestException);
  });

  it('404s an unknown practice', async () => {
    prisma.tenant.findUnique.mockResolvedValue(null);
    await expect(service.requestClosure(1n, 9n, 'dr-smith')).rejects.toThrow(NotFoundException);
  });
});

describe('PracticeClosureService.purgeClosedPractice', () => {
  let prisma: any, tx: any, order: string[], service: PracticeClosureService;

  const elapsed = () => new Date(Date.now() - (CLOSURE_GRACE_DAYS + 1) * DAY);

  beforeEach(() => {
    ({ prisma, tx, order } = makePrisma());
    service = new PracticeClosureService(prisma, new PaystackService());
    prisma.tenant.findUnique.mockResolvedValue({
      slug: 'dr-smith',
      closureRequestedAt: elapsed(),
    });
  });

  describe('refuses to run unless every precondition holds', () => {
    it('404s an unknown practice', async () => {
      prisma.tenant.findUnique.mockResolvedValue(null);
      await expect(service.purgeClosedPractice(1n, 'dr-smith')).rejects.toThrow(NotFoundException);
    });

    it('requires the slug confirmation', async () => {
      await expect(service.purgeClosedPractice(1n, 'nope')).rejects.toThrow(BadRequestException);
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('refuses a practice that never requested closure', async () => {
      prisma.tenant.findUnique.mockResolvedValue({ slug: 'dr-smith', closureRequestedAt: null });
      await expect(service.purgeClosedPractice(1n, 'dr-smith')).rejects.toThrow(BadRequestException);
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('refuses while the retention window is still open', async () => {
      prisma.tenant.findUnique.mockResolvedValue({
        slug: 'dr-smith',
        closureRequestedAt: new Date(Date.now() - 1 * DAY),
      });
      await expect(service.purgeClosedPractice(1n, 'dr-smith')).rejects.toThrow(BadRequestException);
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('allows it the moment the window has elapsed', async () => {
      await expect(service.purgeClosedPractice(1n, 'dr-smith')).resolves.toBeDefined();
    });
  });

  describe('deletion order', () => {
    it('removes bookings before profiles', async () => {
      // ConsultBooking.client -> Profile is RESTRICT: reversing these two makes
      // Postgres refuse to delete any client who has ever booked.
      await service.purgeClosedPractice(1n, 'dr-smith');
      expect(order.indexOf('bookings')).toBeLessThan(order.indexOf('profiles'));
    });

    it('removes clinical notes and submissions before bookings', async () => {
      await service.purgeClosedPractice(1n, 'dr-smith');
      expect(order.indexOf('clinicalNotes')).toBeLessThan(order.indexOf('bookings'));
      expect(order.indexOf('formSubmissions')).toBeLessThan(order.indexOf('bookings'));
    });

    it('removes submissions before the forms they belong to', async () => {
      await service.purgeClosedPractice(1n, 'dr-smith');
      expect(order.indexOf('formSubmissions')).toBeLessThan(order.indexOf('forms'));
    });

    it('removes the tenant last', async () => {
      await service.purgeClosedPractice(1n, 'dr-smith');
      expect(order[order.length - 1]).toBe('tenant');
    });

    it('runs entirely in one transaction', async () => {
      await service.purgeClosedPractice(1n, 'dr-smith');
      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    });
  });

  describe('shared logins', () => {
    it('deletes a login left with no profile anywhere', async () => {
      tx.profile.count.mockResolvedValue(0);
      const result = await service.purgeClosedPractice(1n, 'dr-smith');
      expect(tx.user.delete).toHaveBeenCalledWith({ where: { id: 42n } });
      expect(result.deleted.users).toBe(1);
    });

    it('keeps a login that still has a profile at another practice', async () => {
      tx.profile.count.mockResolvedValue(1);
      const result = await service.purgeClosedPractice(1n, 'dr-smith');
      expect(tx.user.delete).not.toHaveBeenCalled();
      expect(result.deleted.users).toBe(0);
    });
  });

  it('reports what it deleted', async () => {
    const result = await service.purgeClosedPractice(1n, 'dr-smith');
    expect(result.slug).toBe('dr-smith');
    expect(result.deleted).toMatchObject({ tenant: 1, bookings: 1, clinicalNotes: 1 });
  });
});

/* Only the network is faked: the real PaystackService runs against a stubbed fetch. */
function paystackAnswers(ok: boolean) {
  const fetch = vi.fn(async (_url: string, _init?: RequestInit) => ({ ok, json: async () => (ok ? { data: {} } : { message: 'Subscription not found' }) }));
  vi.stubGlobal('fetch', fetch);
  return fetch;
}

describe('closing a paid practice', () => {
  let prisma: any, tx: any, service: PracticeClosureService;

  beforeEach(() => {
    ({ prisma, tx } = makePrisma());
    prisma.tenant.update = vi.fn();
    service = new PracticeClosureService(prisma, new PaystackService());
    prisma.profile.findFirst.mockResolvedValue({ role: 'OWNER' });
    prisma.tenant.findUnique.mockResolvedValue({
      slug: 'dr-smith',
      closureRequestedAt: null,
      paystackSubscriptionCode: 'SUB_1',
      paystackSubscriptionToken: 'tok',
      subscriptionStatus: 'active',
    });
  });

  it('cancels the Paystack subscription before closing, so the card is never charged again', async () => {
    const fetch = paystackAnswers(true);
    await service.requestClosure(1n, 9n, 'dr-smith');
    expect(fetch.mock.calls[0][0]).toMatch(/\/subscription\/disable$/);
    expect(JSON.parse((fetch.mock.calls[0][1] as any).body)).toEqual({ code: 'SUB_1', token: 'tok' });
    expect(prisma.tenant.update).toHaveBeenCalledWith({ where: { id: 1n }, data: { subscriptionStatus: 'cancelled' } });
    expect(tx.tenant.update).toHaveBeenCalled();
  });

  it('closes nothing when Paystack cannot cancel it', async () => {
    paystackAnswers(false);
    await expect(service.requestClosure(1n, 9n, 'dr-smith')).rejects.toThrow(/couldn't cancel your subscription/);
    expect(tx.tenant.update).not.toHaveBeenCalled();
  });
});

describe('PracticeClosureService.deleteOwnTherapistAccount', () => {
  let prisma: any, tx: any, service: PracticeClosureService;
  let slug = 'ada-obi';

  const owns = (intent: 'PROFILE' | 'PRACTICE', s = 'ada-obi', name = 'Ada Obi') => {
    slug = s;
    return [{ id: 5n, tenantId: 3n, tenant: { name, slug: s, onboardingIntent: intent } }];
  };

  beforeEach(async () => {
    const hash = await bcrypt.hash('right-password', 4);
    ({ prisma, tx } = makePrisma());
    prisma.user = { findUnique: vi.fn().mockResolvedValue({ password: hash }) };
    prisma.profile.findMany = vi.fn().mockResolvedValue(owns('PROFILE'));
    prisma.profile.findFirst.mockResolvedValue({ role: 'OWNER' });
    prisma.tenant.findUnique.mockImplementation(async () => ({ slug, closureRequestedAt: null, paystackSubscriptionCode: null, subscriptionStatus: null }));
    tx.practitionerProfile = { deleteMany: vi.fn() };
    tx.profile.updateMany = vi.fn();
    tx.user.update = vi.fn();
    service = new PracticeClosureService(prisma, new PaystackService());
  });

  it('needs the right password', async () => {
    await expect(service.deleteOwnTherapistAccount(42n, 'wrong', [])).rejects.toThrow(ForbiddenException);
    await expect(service.deleteOwnTherapistAccount(42n, '', [])).rejects.toThrow(BadRequestException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('is not a way for a client to delete their account', async () => {
    prisma.profile.findMany.mockResolvedValue([]);
    await expect(service.deleteOwnTherapistAccount(42n, 'right-password', [])).rejects.toThrow(/no therapist account/);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('closes a practice with Desk only when its address is typed to confirm', async () => {
    prisma.profile.findMany.mockResolvedValue(owns('PRACTICE', 'calm-clinic', 'Calm Clinic'));
    await expect(service.deleteOwnTherapistAccount(42n, 'right-password', [])).rejects.toThrow(/Type calm-clinic to confirm closing Calm Clinic/);
    expect(prisma.$transaction).not.toHaveBeenCalled();

    await service.deleteOwnTherapistAccount(42n, 'right-password', [' Calm-Clinic ']);
    expect(tx.tenant.update.mock.calls[0][0]).toMatchObject({ where: { id: 3n }, data: { isActive: false, closureRequestedBy: 5n } });
    expect(tx.user.update).toHaveBeenCalled();
  });

  it('deletes a profile-only account: practice closed, profile gone, login unusable', async () => {
    const result = await service.deleteOwnTherapistAccount(42n, 'right-password', undefined);
    expect(result.closed).toBe(1);
    expect(tx.tenant.update.mock.calls[0][0]).toMatchObject({ where: { id: 3n }, data: { isActive: false, closureRequestedBy: 5n } });
    expect(tx.practitionerProfile.deleteMany).toHaveBeenCalledWith({ where: { userId: 42n } });
    expect(tx.token.deleteMany).toHaveBeenCalledWith({ where: { userId: 42n } });
    const data = tx.user.update.mock.calls[0][0].data;
    expect(data.email).toBe('erased-user-42@erased.invalid');
    expect(await bcrypt.compare('right-password', data.password)).toBe(false);
  });
});
