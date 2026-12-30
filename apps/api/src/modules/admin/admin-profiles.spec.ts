import { describe, expect, it, vi } from 'vitest';
import { AdminService } from './admin.service';

const now = new Date('2026-12-01T00:00:00Z');
const ada = { handle: 'ada-obi', status: 'PUBLISHED' };
const tenant = { id: 4n, name: 'Calm', slug: 'calm', createdAt: now, _count: { profiles: 0, bookings: 0, services: 0 } };

function make(prisma: Record<string, unknown>) {
  const empty = { findMany: vi.fn().mockResolvedValue([]) };
  return new AdminService({ consultBooking: empty, planSession: empty, ...prisma } as any);
}

describe('public profiles in the console', () => {
  it('lists the profiles of a practice\'s staff, never its clients', async () => {
    const findMany = vi.fn().mockResolvedValue([{ ...tenant, profiles: [{ user: { practitionerProfile: ada } }] }]);
    const [row] = await make({ tenant: { findMany } }).listTenants();
    expect(row.publicProfiles).toEqual([ada]);
    expect(findMany.mock.calls[0][0].include.profiles.where.role.in).not.toContain('CLIENT');
  });

  it('gives each staff member their profile, or null without one or without a login', async () => {
    const person = { id: 1n, email: 'a@x.example', role: 'THERAPIST', status: 'active', firstName: 'A', lastName: null, avatarUrl: null };
    const profile = {
      findMany: vi.fn(async ({ where }: any) =>
        where.role === 'CLIENT'
          ? []
          : [{ ...person, user: { practitionerProfile: ada } }, { ...person, user: { practitionerProfile: null } }, { ...person, user: null }],
      ),
    };
    const detail = await make({ tenant: { findUnique: vi.fn().mockResolvedValue(tenant) }, profile }).getTenantDetail(4n);
    expect(detail.staff.map((s) => s.publicProfile)).toEqual([ada, null, null]);
  });
});
