import { BadRequestException, NotFoundException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { ConsultService } from './consult.service';
import { offeringTherapists, offers, setOfferingTherapists } from './service-therapists';

/**
 * Clinic teams: one service list per practice, plus who offers each service.
 * No rows = every bookable therapist, so practices that never set it are unchanged.
 */

const TENANT = 1n;
const ADULTS = 7n; // offers adult therapy only
const CHILDREN = 8n; // offers child & adolescent therapy
const CHILD_SERVICE = 30n;

function table(rows: Array<{ serviceId: bigint; profileId: bigint }> = []) {
  const data = [...rows];
  return {
    data,
    findMany: vi.fn(async ({ where }: any) => data.filter((r) => (!where.serviceId || r.serviceId === where.serviceId))),
    deleteMany: vi.fn(async ({ where }: any) => {
      for (let i = data.length - 1; i >= 0; i--) if (data[i]!.serviceId === where.serviceId) data.splice(i, 1);
      return { count: 0 };
    }),
    createMany: vi.fn(async ({ data: add }: any) => {
      data.push(...add);
      return { count: add.length };
    }),
  };
}

describe('who offers a service', () => {
  it('no rows means everyone; rows mean only those therapists', async () => {
    expect(await offeringTherapists({ consultServiceTherapist: table() } as any, TENANT, CHILD_SERVICE)).toBeNull();
    const only = await offeringTherapists({ consultServiceTherapist: table([{ serviceId: CHILD_SERVICE, profileId: CHILDREN }]) } as any, TENANT, CHILD_SERVICE);
    expect(offers(only, CHILDREN)).toBe(true);
    expect(offers(only, ADULTS)).toBe(false);
    expect(offers(null, ADULTS)).toBe(true);
  });

  describe('setting it', () => {
    const db = (therapists: bigint[] = [ADULTS, CHILDREN]) => {
      const t = table();
      return {
        t,
        db: {
          consultServiceTherapist: t,
          consultService: { findFirst: vi.fn(async ({ where }: any) => (where.id === CHILD_SERVICE ? { id: CHILD_SERVICE } : null)) },
          consultTherapistProfile: { findMany: vi.fn(async ({ where }: any) => therapists.filter((p) => where.profileId.in.includes(p)).map((profileId) => ({ profileId }))) },
        } as any,
      };
    };

    it('stores the chosen therapists, and an empty list goes back to everyone', async () => {
      const { db: d, t } = db();
      expect(await setOfferingTherapists(d, TENANT, CHILD_SERVICE, [String(CHILDREN)])).toEqual({ therapistIds: ['8'] });
      expect(t.data).toEqual([{ tenantId: TENANT, serviceId: CHILD_SERVICE, profileId: CHILDREN }]);
      expect(await setOfferingTherapists(d, TENANT, CHILD_SERVICE, [])).toEqual({ therapistIds: null });
      expect(t.data).toEqual([]);
    });

    it('refuses a therapist from another practice, or anything that is not an id', async () => {
      const { db: d, t } = db([ADULTS]);
      await expect(setOfferingTherapists(d, TENANT, CHILD_SERVICE, ['999'])).rejects.toBeInstanceOf(BadRequestException);
      await expect(setOfferingTherapists(d, TENANT, CHILD_SERVICE, 'all')).rejects.toBeInstanceOf(BadRequestException);
      await expect(setOfferingTherapists(d, TENANT, CHILD_SERVICE, [1])).rejects.toBeInstanceOf(BadRequestException);
      expect(t.data).toEqual([]);
    });

    it('refuses a service that is not this practice’s', async () => {
      const { db: d } = db();
      await expect(setOfferingTherapists(d, TENANT, 99n, [String(CHILDREN)])).rejects.toBeInstanceOf(NotFoundException);
    });
  });
});

describe('booking with a team', () => {
  const start = new Date(Date.now() + 3 * 86_400_000);
  const slot = (id: bigint, providerProfileId: bigint, serviceId: bigint | null = null) => ({
    id, serviceId, providerProfileId, channel: 'VIDEO', allowsOnline: true, allowsInPerson: false, locationId: null,
    startsAt: start, endsAt: new Date(start.getTime() + 60 * 60_000),
    therapist: { offersOnline: true, offersInPerson: false, workLocations: [], profile: { firstName: 'T', lastName: String(providerProfileId), avatarUrl: null } },
  });

  function consult(rows: Array<{ serviceId: bigint; profileId: bigint }>) {
    const prisma: any = {
      profile: { findMany: vi.fn().mockResolvedValue([]) },
      consultServiceTherapist: table(rows),
      consultAvailability: { findMany: vi.fn().mockResolvedValue([slot(1n, ADULTS), slot(2n, CHILDREN), slot(3n, ADULTS, CHILD_SERVICE)]) },
      consultService: { findFirst: vi.fn().mockResolvedValue({ durationMinutes: 50, formats: [] }) },
      timeOff: { findMany: vi.fn().mockResolvedValue([]) },
    };
    return { prisma, service: new ConsultService(prisma, {} as any, {} as any, {} as any, {} as any, {} as any, {} as any) };
  }

  it('availability for a service shows only the therapists who offer it, open or named slots alike', async () => {
    const { service } = consult([{ serviceId: CHILD_SERVICE, profileId: CHILDREN }]);
    const slots = await service.getPublicAvailability(TENANT, undefined, CHILD_SERVICE);
    expect(slots.map((s) => s.id)).toEqual(['2']);
  });

  it('a service nobody was chosen for is open to every therapist, as before', async () => {
    const { service } = consult([]);
    const slots = await service.getPublicAvailability(TENANT, undefined, CHILD_SERVICE);
    expect(slots.map((s) => s.id).sort()).toEqual(['1', '2', '3']);
  });
});
