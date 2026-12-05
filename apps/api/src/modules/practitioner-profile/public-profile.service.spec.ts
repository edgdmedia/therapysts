import { GoneException, NotFoundException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { feeRange, PublicProfileService, splitSpecialties } from './public-profile.service';

const ROW = {
  id: 1n,
  userId: 7n,
  handle: 'adaeze',
  status: 'PUBLISHED',
  kind: 'COUNSELLOR',
  templateKey: 'private-practice-counsellor',
  themeKey: 'warm',
  layoutKey: 'split',
  displayName: 'Adaeze Okonkwo',
  pronouns: 'she/her',
  photoKey: 'profiles/1/photo-ab.jpg',
  previewImageKey: null,
  headline: 'Calm support',
  about: '<script>alert(1)</script> I help adults.',
  approach: 'CBT',
  introVideoKey: 'private/video.mp4',
  credentialsText: 'MSc',
  city: 'Lagos',
  countryCode: 'NG',
  offersOnline: true,
  offersInPerson: false,
  acceptingClients: true,
  faithIntegration: null,
  otherSpecialties: null,
  supervisedBy: null,
  showPlatformExperience: true,
  selfReportedYears: 6,
  selfReportedClientsBucket: '50-100',
  feeRangeText: '₦20,000',
  bookingMode: 'NONE',
  externalBookingUrl: 'https://cal.example/ada',
  contactEmailPublic: 'hello@ada.example',
  socialLinks: { website: 'https://ada.example', instagram: 'javascript:alert(1)', unknown: 'https://x.example' },
  places: [
    {
      isMain: true,
      sortOrder: 0,
      tenant: { name: 'Ada Practice', slug: 'ada', customDomain: null, customDomainStatus: 'PENDING', isActive: true },
      therapistProfile: { allowProfileBooking: true },
    },
  ],
  completenessScore: 80,
  publishedAt: new Date('2026-11-01T10:00:00Z'),
  lastActiveAt: new Date(),
  createdAt: new Date(),
  updatedAt: new Date('2026-11-02T10:00:00Z'),
  taxonomy: [
    { isPrimary: false, term: { kind: 'SPECIALTY', key: 'anxiety', label: 'Anxiety', sortOrder: 10, isActive: true } },
    { isPrimary: true, term: { kind: 'SPECIALTY', key: 'grief', label: 'Grief & loss', sortOrder: 40, isActive: true } },
    { isPrimary: false, term: { kind: 'SPECIALTY', key: 'retired', label: 'Retired term', sortOrder: 5, isActive: false } },
    { isPrimary: false, term: { kind: 'LANGUAGE', key: 'yoruba', label: 'Yoruba', sortOrder: 20, isActive: true } },
  ],
  timeline: [{ id: 9n, profileId: 1n, type: 'EDUCATION', title: 'MSc', organisation: 'UNILAG', startYear: 2014, endYear: 2016, description: null, sortOrder: 0 }],
};

function setup(row: Record<string, unknown> | null = ROW, moved: unknown = null, memberships: unknown[] = []) {
  const prisma: any = {
    practitionerProfile: { findUnique: vi.fn().mockResolvedValue(row), findMany: vi.fn().mockResolvedValue([]) },
    consultTherapistProfile: { findMany: vi.fn().mockResolvedValue(memberships) },
    practitionerHandleHistory: { findUnique: vi.fn().mockResolvedValue(moved) },
    consultService: { findMany: vi.fn().mockResolvedValue([]) },
    consultServiceTherapist: { findMany: vi.fn().mockResolvedValue([]) },
  };
  const storage: any = { configured: vi.fn().mockReturnValue(true), publicUrl: (k: string) => `https://media.example.test/${k}` };
  return { service: new PublicProfileService(prisma, storage), prisma };
}

describe('public profile reads (§6.11)', () => {
  it('returns exactly the allow-listed fields of a published profile', async () => {
    const { service } = setup();
    const result = (await service.byHandle('adaeze')) as any;
    expect(Object.keys(result.profile).sort()).toEqual(
      [
        'about', 'acceptingClients', 'approach', 'bookingMode', 'brandColor', 'city', 'colors', 'contactEmail', 'countryCode', 'credentialsText',
        'deskBookingUrl', 'displayName', 'externalBookingUrl', 'faithIntegration', 'feeRangeText', 'handle', 'headline', 'kind', 'languages', 'layoutKey',
        'modalities', 'offersInPerson', 'offersOnline', 'otherSpecialties', 'photoUrl', 'places', 'populations', 'previewImageUrl', 'pronouns', 'publishedAt',
        'socialLinks', 'specialties', 'supervisedBy', 'themeKey', 'timeline', 'updatedAt', 'yearsInPractice',
      ].sort(),
    );
    const text = JSON.stringify(result);
    for (const secret of ['userId', '"id"', 'photoKey', 'introVideoKey', 'private/video', 'selfReportedClientsBucket', 'completenessScore', 'templateKey']) {
      expect(text).not.toContain(secret);
    }
  });

  it('passes therapist text through unchanged: rendering it safely is the page’s job (§4.3)', async () => {
    const { service } = setup();
    expect(((await service.byHandle('adaeze')) as any).profile.about).toBe('<script>alert(1)</script> I help adults.');
  });

  it('links the photo at the public media address', async () => {
    const { service } = setup();
    expect(((await service.byHandle('adaeze')) as any).profile.photoUrl).toBe('https://media.example.test/profiles/1/photo-ab.jpg');
  });

  it('keeps only known https social links', async () => {
    const { service } = setup();
    expect(((await service.byHandle('adaeze')) as any).profile.socialLinks).toEqual([{ platform: 'website', label: 'Website', url: 'https://ada.example/' }]);
  });

  it('shows the external booking link only in EXTERNAL mode', async () => {
    expect(((await setup().service.byHandle('adaeze')) as any).profile.externalBookingUrl).toBeNull();
    const external = setup({ ...ROW, bookingMode: 'EXTERNAL' });
    expect(((await external.service.byHandle('adaeze')) as any).profile.externalBookingUrl).toBe('https://cal.example/ada');
  });

  it('lists primary specialties first and drops retired terms', async () => {
    const { service } = setup();
    const p = ((await service.byHandle('adaeze')) as any).profile;
    expect(p.specialties).toEqual([
      { key: 'grief', label: 'Grief & loss', primary: true },
      { key: 'anxiety', label: 'Anxiety', primary: false },
    ]);
    expect(p.languages).toEqual([{ key: 'yoruba', label: 'Yoruba' }]);
  });

  it.each(['DRAFT', 'HIDDEN'])('answers 404 for a %s profile, without saying it exists', async (status) => {
    await expect(setup({ ...ROW, status }).service.byHandle('adaeze')).rejects.toBeInstanceOf(NotFoundException);
  });

  it('answers 410 for a suspended profile', async () => {
    await expect(setup({ ...ROW, status: 'SUSPENDED' }).service.byHandle('adaeze')).rejects.toBeInstanceOf(GoneException);
  });

  it('points an old handle at the current one, only while that one is published', async () => {
    const moved = setup(null, { profile: { handle: 'adaeze-o', status: 'PUBLISHED' } });
    expect(await moved.service.byHandle('adaeze')).toEqual({ redirectTo: 'adaeze-o' });
    const hidden = setup(null, { profile: { handle: 'adaeze-o', status: 'HIDDEN' } });
    await expect(hidden.service.byHandle('adaeze')).rejects.toBeInstanceOf(NotFoundException);
  });

  it('refuses a malformed handle without querying', async () => {
    const { service, prisma } = setup();
    await expect(service.byHandle('../etc')).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.practitionerProfile.findUnique).not.toHaveBeenCalled();
  });

  it('builds the sitemap from published profiles only', async () => {
    const { service, prisma } = setup();
    await service.sitemap();
    expect(prisma.practitionerProfile.findMany.mock.calls[0][0].where).toEqual({ status: 'PUBLISHED' });
  });

  it('gives a custom-colour profile its colour and readable palette, and no colour otherwise', async () => {
    const custom = ((await setup({ ...ROW, themeKey: 'custom', brandColor: '#FFEB3B' }).service.byHandle('adaeze')) as any).profile;
    expect(custom.brandColor).toBe('#FFEB3B');
    expect(custom.colors.accent).not.toBe('#FFEB3B');
    expect(custom.colors.background).toBe('#F7FAFE');
    const warm = ((await setup({ ...ROW, themeKey: 'warm', brandColor: '#FFEB3B' }).service.byHandle('adaeze')) as any).profile;
    expect(warm.brandColor).toBeNull();
  });

  describe('per-place consent (§6.9)', () => {
    const mainPlace = {
      isMain: true,
      sortOrder: 0,
      tenant: { name: 'Main Practice', slug: 'main', customDomain: null, customDomainStatus: 'PENDING', isActive: true },
      therapistProfile: { allowProfileBooking: true },
    };
    const secondPlace = {
      isMain: false,
      sortOrder: 1,
      tenant: { name: 'Second Practice', slug: 'second', customDomain: null, customDomainStatus: 'PENDING', isActive: true },
      therapistProfile: { allowProfileBooking: true },
    };

    it('shows each place and whether it takes online bookings', async () => {
      const { service } = setup({ ...ROW, bookingMode: 'DESK', places: [mainPlace, { ...secondPlace, therapistProfile: { allowProfileBooking: false } }] });
      const p = ((await service.byHandle('adaeze')) as any).profile;
      expect(p.places).toEqual([
        { name: 'Main Practice', takesOnlineBookings: true, bookingUrl: expect.stringContaining('/book') },
        { name: 'Second Practice', takesOnlineBookings: false, bookingUrl: null },
      ]);
    });

    it('marks an inactive tenant as not taking bookings', async () => {
      const { service } = setup({ ...ROW, bookingMode: 'DESK', places: [{ ...mainPlace, tenant: { ...mainPlace.tenant, isActive: false } }] });
      const p = ((await service.byHandle('adaeze')) as any).profile;
      expect(p.places[0].takesOnlineBookings).toBe(false);
      expect(p.places[0].bookingUrl).toBeNull();
    });

    it('falls back to the next available place when the main is unavailable', async () => {
      const { service } = setup({
        ...ROW,
        bookingMode: 'DESK',
        places: [
          { ...mainPlace, therapistProfile: { allowProfileBooking: false } },
          secondPlace,
        ],
      });
      const p = ((await service.byHandle('adaeze')) as any).profile;
      // In non-production, tenantWebOrigin returns the same app origin for all tenants,
      // so we check that a booking URL exists (meaning the fallback worked).
      expect(p.deskBookingUrl).toContain('/book');
      expect(p.places[0].takesOnlineBookings).toBe(false);
      expect(p.places[1].takesOnlineBookings).toBe(true);
    });

    it('gives no booking URL when no place is available', async () => {
      const { service } = setup({
        ...ROW,
        bookingMode: 'DESK',
        places: [
          { ...mainPlace, therapistProfile: { allowProfileBooking: false } },
          { ...secondPlace, tenant: { ...secondPlace.tenant, isActive: false } },
        ],
      });
      const p = ((await service.byHandle('adaeze')) as any).profile;
      expect(p.deskBookingUrl).toBeNull();
    });

    it('returns takesOnlineBookings: false for places that cannot book online (renderer shows "Not taking online bookings here right now")', async () => {
      const { service } = setup({ ...ROW, bookingMode: 'DESK', places: [{ ...mainPlace, therapistProfile: { allowProfileBooking: false } }] });
      const p = ((await service.byHandle('adaeze')) as any).profile;
      expect(p.places[0].takesOnlineBookings).toBe(false);
      expect(p.places[0].bookingUrl).toBeNull();
    });

    // Clinic teams: every practice where they're a bookable therapist, not only their own.
    it('adds the clinics they work at after their own practice, with Book with me choosing them there', async () => {
      const clinic = { profileId: 50n, allowProfileBooking: true, showOnProfile: true, tenant: { name: 'Calm Clinic', slug: 'calm', customDomain: null, customDomainStatus: 'PENDING', isActive: true } };
      const { service, prisma } = setup({ ...ROW, bookingMode: 'DESK', places: [{ ...mainPlace, therapistProfileId: 10n }] }, null, [
        { profileId: 10n, allowProfileBooking: true, showOnProfile: true, tenant: mainPlace.tenant }, // already listed as their own
        clinic,
      ]);
      const p = ((await service.byHandle('adaeze')) as any).profile;
      expect(p.places.map((x: any) => x.name)).toEqual(['Main Practice', 'Calm Clinic']);
      expect(p.places[1].bookingUrl).toMatch(/\/book\?therapist=adaeze$/);
      // Only their own therapist rows, in practices that list them.
      expect(prisma.consultTherapistProfile.findMany.mock.calls[0][0].where).toEqual({ isPublic: true, profile: { userId: ROW.userId, status: 'active' } });
    });

    it('leaves out a practice they hid, including their own', async () => {
      const hiddenClinic = { profileId: 50n, allowProfileBooking: true, showOnProfile: false, tenant: { name: 'Calm Clinic', slug: 'calm', customDomain: null, customDomainStatus: 'PENDING', isActive: true } };
      const { service } = setup({ ...ROW, bookingMode: 'DESK', places: [{ ...mainPlace, therapistProfileId: 10n, therapistProfile: { allowProfileBooking: true, showOnProfile: false } }] }, null, [hiddenClinic]);
      const p = ((await service.byHandle('adaeze')) as any).profile;
      expect(p.places).toEqual([]);
      expect(p.deskBookingUrl).toBeNull();
    });
  });
});

describe('splitSpecialties', () => {
  it('turns typed specialties into clean, distinct chips', () => {
    expect(splitSpecialties(' Grief, burnout ,grief,\nPerinatal   care,, ')).toEqual(['Grief', 'burnout', 'Perinatal care']);
    expect(splitSpecialties(null)).toEqual([]);
    expect(splitSpecialties(Array.from({ length: 20 }, (_, i) => `s${i}`).join(','))).toHaveLength(12);
  });
});

describe('fee range (§6.9)', () => {
  it('prices one fee, or a low–high range, leaving free services out', () => {
    expect(feeRange([])).toBeNull();
    expect(feeRange([0])).toBeNull();
    expect(feeRange([2_000_000, 0, 2_000_000])).toBe('₦20,000 per session');
    expect(feeRange([3_000_000, 1_500_000])).toBe('₦15,000–₦30,000 per session');
  });

  it('booking through the Desk shows the fee of the services this therapist offers, not typed text', async () => {
    const place = { ...(ROW as any).places[0], tenantId: 9n, therapistProfileId: 5n };
    const { service, prisma } = setup({ ...ROW, bookingMode: 'DESK', places: [place] });
    prisma.consultService.findMany.mockResolvedValue([
      { id: 1n, priceKobo: 1_500_000n },
      { id: 2n, priceKobo: 2_500_000n },
      { id: 3n, priceKobo: 9_900_000n }, // offered only by another therapist
    ]);
    prisma.consultServiceTherapist.findMany.mockResolvedValue([{ serviceId: 3n, profileId: 6n }]);
    const p = ((await service.byHandle('adaeze')) as any).profile;
    expect(p.feeRangeText).toBe('₦15,000–₦25,000 per session');
    expect(prisma.consultService.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { tenantId: 9n, isActive: true } }));
  });

  it('a profile-only therapist shows the fee they typed', async () => {
    const { service } = setup();
    expect(((await service.byHandle('adaeze')) as any).profile.feeRangeText).toBe('₦20,000');
  });
});
