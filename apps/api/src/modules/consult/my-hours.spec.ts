import { describe, expect, it, vi } from 'vitest';
import { ConsultService } from './consult.service';

/**
 * One diary per person: a therapist sets all their hours on one page. Ada
 * (user 7) is a therapist at her own practice (1, online and in person at
 * location 4) and at Calm Clinic (2, online only).
 */
const ADA = 7n;

function make(stored: any[] = []) {
  const practices = [
    {
      profileId: 10n, tenantId: 1n, sessionLengthMinutes: 50, gapMinutes: 10, offersOnline: true, offersInPerson: true,
      tenant: { name: 'Ada Practice' }, profile: { firstName: 'Ada', lastName: 'Obi' },
      workLocations: [{ location: { id: 4n, name: 'Lekki', isActive: true } }],
    },
    {
      profileId: 20n, tenantId: 2n, sessionLengthMinutes: 60, gapMinutes: 0, offersOnline: true, offersInPerson: false,
      tenant: { name: 'Calm Clinic' }, profile: { firstName: 'Ada', lastName: 'Obi' }, workLocations: [],
    },
  ];
  const prisma: any = {
    consultTherapistProfile: { findMany: vi.fn().mockResolvedValue(practices) },
    therapistHours: {
      findMany: vi.fn(async () => stored),
      deleteMany: vi.fn(async () => { stored.length = 0; return { count: 0 }; }),
      createMany: vi.fn(async ({ data }: any) => { stored.push(...data); return { count: data.length }; }),
    },
    $transaction: vi.fn(async (ops: any[]) => { for (const op of ops) await op; }),
  };
  const service = new ConsultService(prisma, {} as any, {} as any, {} as any, {} as any, {} as any, {} as any);
  const regenerate = vi.spyOn(service, 'regenerateFromPattern').mockResolvedValue(undefined);
  return { service, prisma, stored, regenerate };
}

const block = (over: Record<string, unknown> = {}) => ({ weekday: 0, start: '09:00', end: '13:00', tenantId: null, formats: ['ONLINE'], ...over });

describe('my hours, across every practice', () => {
  it('saves "any practice" and practice blocks, then rebuilds times at every practice', async () => {
    const { service, stored, regenerate } = make();
    const view = await service.replaceMyHours(ADA, {
      hours: [block(), block({ weekday: 1, tenantId: '1', formats: ['IN_PERSON'], locationId: '4' })],
    });
    expect(stored).toEqual([
      { userId: ADA, tenantId: null, weekday: 0, start: '09:00', end: '13:00', allowsOnline: true, allowsInPerson: false, locationId: null },
      { userId: ADA, tenantId: 1n, weekday: 1, start: '09:00', end: '13:00', allowsOnline: false, allowsInPerson: true, locationId: 4n },
    ]);
    expect(regenerate.mock.calls).toEqual([[1n, 10n], [2n, 20n]]);
    expect(view.practices.map((p) => p.name)).toEqual(['Ada Practice', 'Calm Clinic']);
    expect(view.hours[1]).toMatchObject({ tenantId: '1', formats: ['IN_PERSON'], locationId: '4' });
  });

  it('keeps "any practice" hours online only', async () => {
    const { service, stored } = make();
    await expect(service.replaceMyHours(ADA, { hours: [block({ formats: ['IN_PERSON'] })] })).rejects.toThrow(/online only/);
    expect(stored).toEqual([]);
  });

  it("applies each practice's rules: in person only where the practice lets me", async () => {
    const { service } = make();
    await expect(service.replaceMyHours(ADA, { hours: [block({ tenantId: '2', formats: ['IN_PERSON'], locationId: '4' })] })).rejects.toThrow(
      /Calm Clinic: Ada Obi only works online/,
    );
  });

  it('refuses a practice that is not mine, and times that do not make sense', async () => {
    const { service } = make();
    await expect(service.replaceMyHours(ADA, { hours: [block({ tenantId: '99' })] })).rejects.toThrow(/one of your practices/);
    await expect(service.replaceMyHours(ADA, { hours: [block({ end: '08:00' })] })).rejects.toThrow(/end must be after the start/);
    await expect(service.replaceMyHours(ADA, { hours: [block({ start: '9am' })] })).rejects.toThrow(/hours and minutes/);
    await expect(service.replaceMyHours(ADA, { hours: 'all day' })).rejects.toThrow(/as a list/);
  });

  it("hides hours kept for a practice I've left", async () => {
    const { service } = make([
      { weekday: 0, start: '09:00', end: '10:00', tenantId: 3n, allowsOnline: true, allowsInPerson: false, locationId: null },
      { weekday: 0, start: '11:00', end: '12:00', tenantId: null, allowsOnline: true, allowsInPerson: false, locationId: null },
    ]);
    expect((await service.myHours(ADA)).hours.map((h) => h.start)).toEqual(['11:00']);
  });
});
