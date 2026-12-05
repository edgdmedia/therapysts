import { describe, expect, it, vi } from 'vitest';
import { AuthService } from './auth.service';
import { welcomeEmail } from '../notifications/welcome-emails';

// Verifying an email must not undo a practice's decision to switch someone off.
// It once set every profile of the account to active.

type Row = { id: bigint; userId: bigint; tenantId: bigint; email: string; status: string; emailVerified: boolean; emailVerifiedAt: Date | null; createdAt: Date };

function make(profiles: Row[]) {
  const matches = (p: Row, where: Record<string, unknown>) =>
    Object.entries(where).every(([k, v]) => (p as Record<string, unknown>)[k] === v);
  const prisma: any = {
    tenant: { findUnique: vi.fn().mockResolvedValue({ onboardingIntent: 'PRACTICE' }) },
    user: { findUnique: vi.fn().mockResolvedValue({ id: 5n, email: 'ada@x.com' }) },
    token: {
      findFirst: vi.fn().mockResolvedValue({ id: 't1', expiresAt: new Date(Date.now() + 60_000) }),
      deleteMany: vi.fn(),
    },
    profile: {
      findFirst: vi.fn(async () => [...profiles].sort((a, b) => Number(b.emailVerified) - Number(a.emailVerified))[0]),
      findMany: vi.fn(async () => profiles),
      updateMany: vi.fn(async ({ where, data }: any) => {
        const hit = profiles.filter((p) => matches(p, where));
        hit.forEach((p) => Object.assign(p, data));
        return { count: hit.length };
      }),
    },
  };
  const service = new AuthService(prisma, {} as any, { sendEmail: vi.fn().mockResolvedValue({ success: true }) } as any, {} as any, {} as any);
  return service;
}

const row = (over: Partial<Row>): Row => ({ id: 1n, userId: 5n, tenantId: 1n, email: 'ada@x.com', status: 'active', emailVerified: true, emailVerifiedAt: new Date(0), createdAt: new Date(), ...over });
const code = '123456';

describe('verifying an email', () => {
  it('activates the profile that was waiting, and leaves a switched-off staff profile off', async () => {
    const removedStaff = row({ id: 1n, tenantId: 1n, status: 'inactive', emailVerified: true });
    const newOwner = row({ id: 2n, tenantId: 2n, status: 'pending', emailVerified: false, emailVerifiedAt: null });
    await make([removedStaff, newOwner]).verifyEmail({ email: 'ada@x.com', code });

    expect(newOwner).toMatchObject({ status: 'active', emailVerified: true });
    expect(newOwner.emailVerifiedAt).toBeInstanceOf(Date);
    expect(removedStaff.status).toBe('inactive');
  });

  it('keeps when an already verified profile was verified', async () => {
    const before = new Date('2026-01-01T00:00:00Z');
    const verified = row({ id: 1n, emailVerifiedAt: before });
    const pending = row({ id: 2n, tenantId: 2n, status: 'pending', emailVerified: false, emailVerifiedAt: null });
    await make([verified, pending]).verifyEmail({ email: 'ada@x.com', code });
    expect(verified.emailVerifiedAt).toBe(before);
  });
});

describe('the welcome email', () => {
  it('fits what the account signed up for', () => {
    const profile = welcomeEmail('OWNER', 'PROFILE');
    expect(profile).toMatchObject({ title: 'Your free Therapysts profile is ready', link: '/dashboard/profile' });
    expect(JSON.stringify(profile)).toMatch(/free for 14 days/);
    expect(JSON.stringify(profile)).not.toMatch(/SOAP|workspace/);
    expect(welcomeEmail('OWNER', 'PRACTICE')).toMatchObject({ message: expect.stringMatching(/practice workspace is active/), link: '/onboarding' });
    expect(welcomeEmail('CLIENT', 'PRACTICE')).toMatchObject({ link: '/portal', actionLabel: 'Open my account' });
  });
});
