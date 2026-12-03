import { BadRequestException } from '@nestjs/common';
import type { PrismaService } from '../../common/prisma/prisma.service';

/**
 * One person can be a therapist at several practices (their own, and clinics
 * they work at). Each practice keeps its own clients, notes and money; these
 * reads are the only places that look across them, and only at that
 * person's own sessions.
 */

// A cancelled session frees its time; everything else (held, paid, done) holds it.
const HOLDS_TIME = { not: 'CANCELLED' } as const;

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

/** A time someone else took between the list loading and the confirm. */
export const TAKEN = 'That time was taken while you were choosing it';
/** A time staff typed in that the therapist is not free for. */
export const NOT_FREE = "The therapist isn't available at that time. Choose another.";

/** Refuses [start, end) when this practitioner is booked then at another of their practices. */
export async function assertFreeElsewhere(
  db: PrismaService,
  tenantId: bigint,
  providerProfileId: bigint,
  start: Date,
  end: Date,
  message = NOT_FREE,
): Promise<void> {
  const busy = await busyElsewhere(db, tenantId, [providerProfileId], start, end);
  if (clashes(busy.get(String(providerProfileId)), start, end)) throw new BadRequestException(message);
}

/**
 * One diary per person: takes a transaction lock on the therapist (not the
 * practice), so two practices cannot book the same person at once, then
 * checks their other practices. Call inside the booking transaction, before
 * claiming the time; the check sees whatever the last lock holder committed.
 */
export async function holdDiary(
  tx: { $executeRaw: (...args: any[]) => Promise<unknown> },
  db: PrismaService,
  tenantId: bigint,
  providerProfileId: bigint,
  start: Date,
  end: Date,
  message = NOT_FREE,
): Promise<void> {
  const me = await db.profile.findFirst({ where: { id: providerProfileId }, select: { userId: true } });
  const key = me?.userId ? `diary:${me.userId}` : `diary:p${providerProfileId}`;
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${key}, 0))`;
  await assertFreeElsewhere(db, tenantId, providerProfileId, start, end, message);
}

/** Every profile of the same person (all their practices); just this one when it has no login. */
export async function personProfiles(db: PrismaService, profileId: bigint): Promise<{ id: bigint; tenantId: bigint }[]> {
  const me = await db.profile.findFirst({ where: { id: profileId }, select: { id: true, tenantId: true, userId: true } });
  if (!me) return [];
  if (!me.userId) return [{ id: me.id, tenantId: me.tenantId }];
  return db.profile.findMany({ where: { userId: me.userId }, select: { id: true, tenantId: true } });
}
