import { BadRequestException } from '@nestjs/common';
import type { PrismaService } from '../../common/prisma/prisma.service';

/**
 * One person can be a therapist at several practices (their own, and clinics
 * they work at). Each practice keeps its own clients, notes and money; these
 * two reads are the only places that look across them, and only at that
 * person's own sessions.
 */

// A cancelled session frees its time; everything else (held, paid, done) holds it.
const HOLDS_TIME = { not: 'CANCELLED' } as const;

/** My sessions in every practice I belong to, from `from` for `days` days. */
export async function mySessionsAcross(db: PrismaService, userId: bigint, from: Date, days: number) {
  const to = new Date(from.getTime() + days * 86_400_000);
  const mine = await db.profile.findMany({
    where: { userId, status: 'active', tenant: { isActive: true } },
    select: { id: true },
  });
  if (mine.length === 0) return [];
  const rows = await db.consultBooking.findMany({
    where: {
      status: HOLDS_TIME,
      availability: { providerProfileId: { in: mine.map((p) => p.id) }, startsAt: { gte: from, lt: to } },
    },
    select: {
      id: true,
      status: true,
      format: true,
      tenant: { select: { name: true } },
      service: { select: { title: true } },
      client: { select: { firstName: true, lastName: true } },
      availability: { select: { startsAt: true, endsAt: true, providerProfileId: true } },
    },
    orderBy: { availability: { startsAt: 'asc' } },
    take: 500,
  });
  return rows.map((b) => ({
    bookingId: b.id.toString(),
    /** The membership this session belongs to; the switcher opens that practice. */
    profileId: b.availability.providerProfileId.toString(),
    practiceName: b.tenant.name,
    serviceTitle: b.service.title,
    clientName: `${b.client.firstName ?? ''} ${b.client.lastName ?? ''}`.trim() || 'Client',
    startsAt: b.availability.startsAt.toISOString(),
    endsAt: b.availability.endsAt.toISOString(),
    status: b.status,
    format: b.format,
  }));
}

/**
 * For one practice's therapists: the times each is already booked at their
 * OTHER practices, so this practice doesn't offer the same hour twice.
 * Returns providerProfileId → busy intervals. Nothing about those sessions
 * but their times leaves the other practice.
 */
export async function busyElsewhere(
  db: PrismaService,
  tenantId: bigint,
  providerProfileIds: bigint[],
  from: Date,
  to: Date,
): Promise<Map<string, { start: number; end: number }[]>> {
  const busy = new Map<string, { start: number; end: number }[]>();
  if (providerProfileIds.length === 0) return busy;
  const here = await db.profile.findMany({ where: { id: { in: providerProfileIds }, userId: { not: null } }, select: { id: true, userId: true } });
  if (here.length === 0) return busy;
  const elsewhere = await db.profile.findMany({
    where: { userId: { in: here.map((p) => p.userId!) }, tenantId: { not: tenantId } },
    select: { id: true, userId: true },
  });
  if (elsewhere.length === 0) return busy;
  const bookings = await db.consultBooking.findMany({
    where: {
      status: HOLDS_TIME,
      availability: { providerProfileId: { in: elsewhere.map((p) => p.id) }, startsAt: { lt: to }, endsAt: { gt: from } },
    },
    select: { availability: { select: { startsAt: true, endsAt: true, providerProfileId: true } } },
  });
  const userOf = new Map(elsewhere.map((p) => [p.id.toString(), p.userId!.toString()]));
  for (const p of here) {
    const user = p.userId!.toString();
    const times = bookings
      .filter((b) => userOf.get(b.availability.providerProfileId.toString()) === user)
      .map((b) => ({ start: b.availability.startsAt.getTime(), end: b.availability.endsAt.getTime() }));
    if (times.length) busy.set(p.id.toString(), times);
  }
  return busy;
}

/** Does [start, end) overlap any busy interval? */
export function clashes(busy: { start: number; end: number }[] | undefined, start: Date, end: Date): boolean {
  if (!busy) return false;
  const s = start.getTime();
  const e = end.getTime();
  return busy.some((b) => s < b.end && e > b.start);
}

/** Staff see why; a client is only told the time has gone. */
export const BOOKED_ELSEWHERE = 'That time is already booked at another practice this therapist works at. Choose another.';

/** Refuses [start, end) when this practitioner is booked then at another practice. */
export async function assertFreeElsewhere(
  db: PrismaService,
  tenantId: bigint,
  providerProfileId: bigint,
  start: Date,
  end: Date,
  message = BOOKED_ELSEWHERE,
): Promise<void> {
  const busy = await busyElsewhere(db, tenantId, [providerProfileId], start, end);
  if (clashes(busy.get(providerProfileId.toString()), start, end)) throw new BadRequestException(message);
}

const toMinutes = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));

/**
 * My repeating working week in every practice, side by side, with any time
 * that overlaps another practice's marked. Editing stays in each practice.
 */
export async function myHoursAcross(db: PrismaService, userId: bigint) {
  const therapists = await db.consultTherapistProfile.findMany({
    where: { profile: { userId, status: 'active' }, tenant: { isActive: true } },
    select: {
      profileId: true,
      sessionLengthMinutes: true,
      tenant: { select: { name: true } },
      weeklyTimes: { select: { weekday: true, start: true }, orderBy: [{ weekday: 'asc' }, { start: 'asc' }] },
    },
    orderBy: { createdAt: 'asc' },
  });
  const blocks = therapists.flatMap((t) =>
    t.weeklyTimes.map((w) => ({ profileId: t.profileId.toString(), weekday: w.weekday, from: toMinutes(w.start), to: toMinutes(w.start) + t.sessionLengthMinutes })),
  );
  return therapists.map((t) => {
    const id = t.profileId.toString();
    return {
      profileId: id,
      practiceName: t.tenant.name,
      sessionLengthMinutes: t.sessionLengthMinutes,
      times: t.weeklyTimes.map((w) => {
        const from = toMinutes(w.start);
        const to = from + t.sessionLengthMinutes;
        const clash = blocks.find((b) => b.profileId !== id && b.weekday === w.weekday && from < b.to && to > b.from);
        return {
          weekday: w.weekday,
          start: w.start,
          overlapsWith: clash ? therapists.find((o) => o.profileId.toString() === clash.profileId)!.tenant.name : null,
        };
      }),
    };
  });
}

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

/**
 * Saving a working week: refuses any time that overlaps this person's hours
 * at another practice, so the same hour is never offered twice.
 */
export async function assertHoursFreeElsewhere(
  db: PrismaService,
  tenantId: bigint,
  profileId: bigint,
  weekly: { weekday: number; start: string }[],
  lengthMinutes: number,
): Promise<void> {
  if (weekly.length === 0) return;
  const me = await db.profile.findFirst({ where: { id: profileId }, select: { userId: true } });
  if (!me?.userId) return;
  const others = await db.consultTherapistProfile.findMany({
    where: { tenantId: { not: tenantId }, profile: { userId: me.userId, status: 'active' }, tenant: { isActive: true } },
    select: { sessionLengthMinutes: true, tenant: { select: { name: true } }, weeklyTimes: { select: { weekday: true, start: true } } },
  });
  for (const t of weekly) {
    const from = toMinutes(t.start);
    const to = from + lengthMinutes;
    for (const o of others) {
      const hit = o.weeklyTimes.find((w) => w.weekday === t.weekday && from < toMinutes(w.start) + o.sessionLengthMinutes && to > toMinutes(w.start));
      if (hit) {
        throw new BadRequestException(
          `${DAYS[t.weekday] ?? t.weekday} ${t.start} overlaps your hours at ${o.tenant.name} (${hit.start}). Change one of them first.`,
        );
      }
    }
  }
}
