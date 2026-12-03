import { describe, expect, it, vi } from 'vitest';
import { pickTherapist } from './any-therapist';
import { lagosWeekStart } from '../../common/lagos-time';
import { ConsultService } from './consult.service';

/** Decision 9: "any available therapist". */
describe('pickTherapist', () => {
  const counts = new Map([['10', 3], ['20', 1], ['30', 1]]);
  it('keeps a returning client with their own therapist when they are free', () => {
    expect(pickTherapist(['10', '20'], '10', counts)).toBe('10');
  });
  it('otherwise picks the fewest sessions that week, first in the list on a tie', () => {
    expect(pickTherapist(['10', '20', '30'], '99', counts)).toBe('20');
    expect(pickTherapist(['10', '40'], null, counts)).toBe('40');
    expect(pickTherapist([], null, counts)).toBeNull();
  });
});

describe('lagosWeekStart', () => {
  it('is Monday 00:00 in Lagos', () => {
    // Sunday 6 Dec 2026, 23:30 Lagos → week began Monday 30 Nov, 00:00 Lagos.
    expect(lagosWeekStart(new Date('2026-12-06T22:30:00Z')).toISOString()).toBe('2026-11-29T23:00:00.000Z');
    // Monday 7 Dec, 00:30 Lagos → a new week.
    expect(lagosWeekStart(new Date('2026-12-06T23:30:00Z')).toISOString()).toBe('2026-12-06T23:00:00.000Z');
  });
});

describe('booking with any available therapist', () => {
  const AT = '2026-12-09T09:00:00.000Z';
  function make(anyTherapist: boolean) {
    const prisma: any = {
      consultService: { findFirst: vi.fn().mockResolvedValue({ anyTherapist }) },
      consultAvailability: { findFirst: vi.fn().mockResolvedValue({ startsAt: new Date(AT) }) },
      consultBooking: {
        findFirst: vi.fn().mockResolvedValue(null),
        findMany: vi.fn().mockResolvedValue([{ availability: { providerProfileId: 10n } }, { availability: { providerProfileId: 10n } }]),
      },
    };
    const service = new ConsultService(prisma, {} as any, {} as any, {} as any, {} as any, {} as any, {} as any);
    vi.spyOn(service, 'getPublicAvailability').mockResolvedValue([
      { id: '501', providerProfileId: '10', startsAt: AT },
      { id: '502', providerProfileId: '20', startsAt: AT },
      { id: '503', providerProfileId: '20', startsAt: '2026-12-09T10:00:00.000Z' },
    ] as any);
    const assign = (id: bigint) => (service as any).anyTherapistTime(1n, 7n, id, 3n, 'ONLINE');
    return { prisma, assign };
  }

  it('books the free therapist with the fewest sessions that week', async () => {
    expect(await make(true).assign(501n)).toBe(502n);
  });
  it("books a returning client's own therapist when they are free then", async () => {
    const { prisma, assign } = make(true);
    prisma.consultBooking.findFirst.mockResolvedValue({ availability: { providerProfileId: 10n } });
    expect(await assign(502n)).toBe(501n);
  });
  it('leaves the chosen time alone when the service does not allow it', async () => {
    expect(await make(false).assign(501n)).toBe(501n);
  });
});
