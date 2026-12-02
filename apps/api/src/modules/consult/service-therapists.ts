import { BadRequestException, NotFoundException } from '@nestjs/common';

/**
 * Clinic teams: who offers each service. A service with no rows is offered by
 * every bookable therapist (`null` below), so a practice that never sets this
 * behaves exactly as before.
 */

type Db = {
  consultServiceTherapist: {
    findMany(args: any): Promise<Array<{ serviceId: bigint; profileId: bigint }>>;
    deleteMany(args: any): Promise<unknown>;
    createMany(args: any): Promise<unknown>;
  };
};

/** The therapists who offer this service, or null for "everyone". */
export async function offeringTherapists(db: Db, tenantId: bigint, serviceId: bigint): Promise<Set<string> | null> {
  const rows = await db.consultServiceTherapist.findMany({ where: { tenantId, serviceId }, select: { serviceId: true, profileId: true } });
  return rows.length ? new Set(rows.map((r) => r.profileId.toString())) : null;
}

/** Every restricted service of the practice → who offers it. Services absent from the map are open to everyone. */
export async function offeringByService(db: Db, tenantId: bigint): Promise<Map<string, Set<string>>> {
  const rows = await db.consultServiceTherapist.findMany({ where: { tenantId }, select: { serviceId: true, profileId: true } });
  const map = new Map<string, Set<string>>();
  for (const r of rows) {
    const key = r.serviceId.toString();
    if (!map.has(key)) map.set(key, new Set());
    map.get(key)!.add(r.profileId.toString());
  }
  return map;
}

export function offers(offering: Set<string> | null | undefined, profileId: bigint | string): boolean {
  return !offering || offering.has(String(profileId));
}

/**
 * Sets who offers a service. An empty list means everyone. Every id must be a
 * therapist of this practice; the page is never trusted for that.
 */
export async function setOfferingTherapists(
  db: Db & {
    consultService: { findFirst(args: any): Promise<{ id: bigint } | null> };
    consultTherapistProfile: { findMany(args: any): Promise<Array<{ profileId: bigint }>> };
    $transaction?: unknown;
  },
  tenantId: bigint,
  serviceId: bigint,
  input: unknown,
): Promise<{ therapistIds: string[] | null }> {
  if (!Array.isArray(input) || input.some((v) => typeof v !== 'string' || !/^\d+$/.test(v))) {
    throw new BadRequestException('Choose therapists from your practice.');
  }
  const service = await db.consultService.findFirst({ where: { id: serviceId, tenantId }, select: { id: true } });
  if (!service) throw new NotFoundException('That service could not be found.');
  const ids = [...new Set(input as string[])].map((v) => BigInt(v));
  if (ids.length) {
    const found = await db.consultTherapistProfile.findMany({ where: { tenantId, profileId: { in: ids } }, select: { profileId: true } });
    if (found.length !== ids.length) throw new BadRequestException('Choose therapists from your practice.');
  }
  await db.consultServiceTherapist.deleteMany({ where: { tenantId, serviceId } });
  if (ids.length) {
    await db.consultServiceTherapist.createMany({ data: ids.map((profileId) => ({ tenantId, serviceId, profileId })) });
  }
  return { therapistIds: ids.length ? ids.map(String) : null };
}
