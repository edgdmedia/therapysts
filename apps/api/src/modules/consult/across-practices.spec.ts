import { describe, expect, it, vi } from 'vitest';
import { assertFreeElsewhere, assertHoursFreeElsewhere, busyElsewhere, clashes, myHoursAcross, mySessionsAcross } from './across-practices';

// Ada (user 7) is therapist 10 at her own practice (tenant 1) and therapist 20 at Calm Clinic (tenant 2).
const at = (iso: string, mins = 50) => ({ startsAt: new Date(iso), endsAt: new Date(new Date(iso).getTime() + mins * 60_000) });

describe('busy at another practice', () => {
  it('finds the times a therapist is booked at their other practices, and only theirs', async () => {
    const db: any = {
      profile: {
        findMany: vi
          .fn()
          .mockResolvedValueOnce([{ id: 10n, userId: 7n }]) // therapists here
          .mockResolvedValueOnce([{ id: 20n, userId: 7n }]), // the same people elsewhere
      },
      consultBooking: { findMany: vi.fn().mockResolvedValue([{ availability: { ...at('2026-12-07T09:00:00Z'), providerProfileId: 20n } }]) },
    };
    const busy = await busyElsewhere(db, 1n, [10n], new Date('2026-12-07T00:00:00Z'), new Date('2026-12-08T00:00:00Z'));
    expect(db.profile.findMany.mock.calls[1][0].where).toEqual({ userId: { in: [7n] }, tenantId: { not: 1n } });
    expect(db.consultBooking.findMany.mock.calls[0][0].where.status).toEqual({ not: 'CANCELLED' });
    const nine = at('2026-12-07T09:00:00Z');
    const overlapping = at('2026-12-07T09:30:00Z');
    const later = at('2026-12-07T10:00:00Z');
    expect(clashes(busy.get('10'), nine.startsAt, nine.endsAt)).toBe(true);
    expect(clashes(busy.get('10'), overlapping.startsAt, overlapping.endsAt)).toBe(true);
    expect(clashes(busy.get('10'), later.startsAt, later.endsAt)).toBe(false); // back-to-back is fine
  });

  it('asks nothing more for a therapist with no other practice', async () => {
    const db: any = { profile: { findMany: vi.fn().mockResolvedValueOnce([{ id: 10n, userId: 7n }]).mockResolvedValueOnce([]) }, consultBooking: { findMany: vi.fn() } };
    expect((await busyElsewhere(db, 1n, [10n], new Date(), new Date())).size).toBe(0);
    expect(db.consultBooking.findMany).not.toHaveBeenCalled();
  });
});

describe('my sessions in all practices', () => {
  it('lists only my own sessions, each with its practice', async () => {
    const db: any = {
      profile: { findMany: vi.fn().mockResolvedValue([{ id: 10n }, { id: 20n }]) },
      consultBooking: {
        findMany: vi.fn().mockResolvedValue([
          {
            id: 900n,
            status: 'CONFIRMED',
            format: 'ONLINE',
            tenant: { name: 'Calm Clinic' },
            service: { title: 'Individual therapy' },
            client: { firstName: 'Bola', lastName: 'A.' },
            availability: { ...at('2026-12-07T09:00:00Z'), providerProfileId: 20n },
          },
        ]),
      },
    };
    const rows = await mySessionsAcross(db, 7n, new Date('2026-12-07T00:00:00Z'), 7);
    expect(db.profile.findMany.mock.calls[0][0].where).toEqual({ userId: 7n, status: 'active', tenant: { isActive: true } });
    expect(db.consultBooking.findMany.mock.calls[0][0].where.availability.providerProfileId).toEqual({ in: [10n, 20n] });
    expect(rows).toEqual([
      expect.objectContaining({ bookingId: '900', profileId: '20', practiceName: 'Calm Clinic', clientName: 'Bola A.', startsAt: '2026-12-07T09:00:00.000Z' }),
    ]);
  });
});

describe('my working hours in all practices', () => {
  it('shows each practice’s week and marks times that overlap another practice', async () => {
    const db: any = {
      consultTherapistProfile: {
        findMany: vi.fn().mockResolvedValue([
          { profileId: 10n, sessionLengthMinutes: 50, tenant: { name: 'Ada Practice' }, weeklyTimes: [{ weekday: 0, start: '09:00' }, { weekday: 0, start: '11:00' }] },
          { profileId: 20n, sessionLengthMinutes: 60, tenant: { name: 'Calm Clinic' }, weeklyTimes: [{ weekday: 0, start: '09:30' }, { weekday: 1, start: '09:00' }] },
        ]),
      },
    };
    const [own, clinic] = await myHoursAcross(db, 7n);
    expect(db.consultTherapistProfile.findMany.mock.calls[0][0].where).toEqual({ profile: { userId: 7n, status: 'active' }, tenant: { isActive: true } });
    expect(own.times).toEqual([
      { weekday: 0, start: '09:00', overlapsWith: 'Calm Clinic' },
      { weekday: 0, start: '11:00', overlapsWith: null },
    ]);
    expect(clinic.times).toEqual([
      { weekday: 0, start: '09:30', overlapsWith: 'Ada Practice' },
      { weekday: 1, start: '09:00', overlapsWith: null },
    ]);
  });
});

describe('refusing a time taken at another practice', () => {
  const booked = () => ({
    profile: { findMany: vi.fn().mockResolvedValueOnce([{ id: 10n, userId: 7n }]).mockResolvedValueOnce([{ id: 20n, userId: 7n }]) },
    consultBooking: { findMany: vi.fn().mockResolvedValue([{ availability: { ...at('2026-12-07T09:00:00Z'), providerProfileId: 20n } }]) },
  });

  it('tells staff why, and a client only that the time has gone', async () => {
    const t = at('2026-12-07T09:30:00Z');
    await expect(assertFreeElsewhere(booked() as any, 1n, 10n, t.startsAt, t.endsAt)).rejects.toThrow(/another practice/);
    await expect(assertFreeElsewhere(booked() as any, 1n, 10n, t.startsAt, t.endsAt, 'That time is no longer available')).rejects.toThrow(
      'That time is no longer available',
    );
  });

  it('lets a free time through', async () => {
    const t = at('2026-12-07T11:00:00Z');
    await expect(assertFreeElsewhere(booked() as any, 1n, 10n, t.startsAt, t.endsAt)).resolves.toBeUndefined();
  });
});

describe('saving working hours', () => {
  const db = () =>
    ({
      profile: { findFirst: vi.fn().mockResolvedValue({ userId: 7n }) },
      consultTherapistProfile: {
        findMany: vi.fn().mockResolvedValue([{ sessionLengthMinutes: 50, tenant: { name: 'Calm Clinic' }, weeklyTimes: [{ weekday: 0, start: '09:00' }] }]),
      },
    }) as any;

  it('refuses a time that overlaps my hours at another practice', async () => {
    await expect(assertHoursFreeElsewhere(db(), 1n, 10n, [{ weekday: 0, start: '09:30' }], 50)).rejects.toThrow(
      'Monday 09:30 overlaps your hours at Calm Clinic (09:00)',
    );
  });

  it('allows back-to-back times and other days', async () => {
    await expect(assertHoursFreeElsewhere(db(), 1n, 10n, [{ weekday: 0, start: '09:50' }, { weekday: 1, start: '09:00' }], 50)).resolves.toBeUndefined();
  });

  it('only looks at my other practices', async () => {
    const d = db();
    await assertHoursFreeElsewhere(d, 1n, 10n, [{ weekday: 2, start: '09:00' }], 50);
    expect(d.consultTherapistProfile.findMany.mock.calls[0][0].where).toMatchObject({ tenantId: { not: 1n }, profile: { userId: 7n } });
  });
});
