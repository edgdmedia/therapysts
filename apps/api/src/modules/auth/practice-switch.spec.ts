import { BadRequestException, NotFoundException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { describe, expect, it, vi } from 'vitest';
import { AuthService } from './auth.service';
import { signInOrder, switchable } from './practice-choice';

// One person: owns Ada Practice, works at Calm Clinic and Hope Centre.
const at = (id: bigint, tenantId: bigint, name: string, role: string, created: string, over: Record<string, unknown> = {}) => ({
  id,
  tenantId,
  email: 'ada@example.test',
  username: 'ada',
  firstName: 'Ada',
  lastName: null,
  type: 'therapist',
  role,
  status: 'active',
  emailVerified: true,
  avatarUrl: null,
  createdAt: new Date(created),
  tenant: { id: tenantId, name, slug: name.toLowerCase().replace(/ /g, '-'), logoUrl: null, isActive: true, subscriptionTier: 'CLINIC', subscriptionStatus: 'active' },
  consultTherapistProfile: null,
  ...over,
});
const own = at(10n, 1n, 'Ada Practice', 'OWNER', '2026-01-01');
const calm = at(20n, 2n, 'Calm Clinic', 'THERAPIST', '2026-06-01');
const hope = at(30n, 3n, 'Hope Centre', 'THERAPIST', '2026-09-01');

describe('which practice sign-in lands in', () => {
  it('the one they own, even when they joined clinics later', () => {
    expect(signInOrder([hope, calm, own])[0]).toBe(own);
  });

  it('otherwise the most recent working one; never a closed practice or ended membership first', () => {
    expect(signInOrder([calm, hope])[0]).toBe(hope);
    const closedOwn = { ...own, tenant: { ...own.tenant, isActive: false } };
    expect(signInOrder([closedOwn, calm])[0]).toBe(calm);
    const ended = { ...hope, status: 'inactive' };
    expect(signInOrder([ended, calm])[0]).toBe(calm);
  });

  it('the switcher offers only working, verified staff memberships', () => {
    const client = at(40n, 4n, 'Other', 'CLIENT', '2026-10-01');
    const unverified = { ...at(50n, 5n, 'New', 'THERAPIST', '2026-10-02'), emailVerified: false };
    expect(switchable([hope, client, unverified, calm, own]).map((p) => p.tenant.name)).toEqual(['Ada Practice', 'Hope Centre', 'Calm Clinic']);
  });
});

function setup(profiles: unknown[]) {
  const prisma: any = {
    user: { findUnique: vi.fn().mockResolvedValue({ platformRole: null }) },
    profile: { findMany: vi.fn().mockResolvedValue(profiles) },
  };
  const sessions: any = { revokeSession: vi.fn().mockResolvedValue(1), startSession: vi.fn().mockResolvedValue(undefined) };
  const jwt = new JwtService({ secret: 'test-secret' });
  return { service: new AuthService(prisma, jwt, {} as any, sessions), prisma, sessions, jwt };
}

describe('the practice switcher', () => {
  it('lists their practices, own first, the current one marked', async () => {
    const { service } = setup([calm, hope, own]);
    const list = await service.listPractices(7n, 20n);
    expect(list.map((p) => [p.name, p.role, p.current])).toEqual([
      ['Ada Practice', 'OWNER', false],
      ['Hope Centre', 'THERAPIST', false],
      ['Calm Clinic', 'THERAPIST', true],
    ]);
  });

  it('moves them into another of their practices with a new session', async () => {
    const { service, prisma, sessions, jwt } = setup([calm]);
    const result = await service.switchPractice(7n, '20', 'sid-old');
    // Only this user's own membership can be asked for.
    expect(prisma.profile.findMany.mock.calls[0][0].where).toEqual({ id: 20n, userId: 7n });
    expect(sessions.revokeSession).toHaveBeenCalledWith('sid-old', 7n);
    expect(jwt.decode(result.accessToken)).toMatchObject({ profileId: '20', tenantId: '2' });
    expect(result.profile).toMatchObject({ tenantSlug: 'calm-clinic', role: 'THERAPIST' });
  });

  it('refuses someone else’s membership, an ended one, and nonsense, keeping the current session', async () => {
    const other = setup([]);
    await expect(other.service.switchPractice(7n, '99', 'sid-old')).rejects.toBeInstanceOf(NotFoundException);
    const ended = setup([{ ...calm, status: 'inactive' }]);
    await expect(ended.service.switchPractice(7n, '20', 'sid-old')).rejects.toBeInstanceOf(NotFoundException);
    await expect(setup([]).service.switchPractice(7n, 'abc', 'sid-old')).rejects.toBeInstanceOf(BadRequestException);
    expect(other.sessions.revokeSession).not.toHaveBeenCalled();
    expect(ended.sessions.revokeSession).not.toHaveBeenCalled();
  });
});

describe('a client seen by several practices', () => {
  const asClient = (p: ReturnType<typeof at>) => ({ ...p, type: 'client', role: 'CLIENT' });

  it('moves into their portal at another practice, with a new session', async () => {
    const { service, sessions, jwt } = setup([asClient(calm)]);
    const result = await service.switchClientPractice(7n, '20', 'sid-old');
    expect(sessions.revokeSession).toHaveBeenCalledWith('sid-old', 7n);
    expect(jwt.decode(result.accessToken)).toMatchObject({ profileId: '20', tenantId: '2' });
    expect(result.profile).toMatchObject({ tenantSlug: 'calm-clinic', role: 'CLIENT' });
  });

  it('never reaches a staff membership, and the staff switcher never reaches a client record', async () => {
    await expect(setup([calm]).service.switchClientPractice(7n, '20', 'sid')).rejects.toBeInstanceOf(NotFoundException);
    await expect(setup([asClient(calm)]).service.switchPractice(7n, '20', 'sid')).rejects.toBeInstanceOf(NotFoundException);
    await expect(setup([{ ...asClient(calm), emailVerified: false }]).service.switchClientPractice(7n, '20', 'sid')).rejects.toBeInstanceOf(NotFoundException);
  });
});
