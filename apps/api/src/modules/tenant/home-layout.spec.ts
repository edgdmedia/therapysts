import { describe, expect, it, vi } from 'vitest';
import { BadRequestException } from '@nestjs/common';
import { TenantService, PUBLIC_TENANT_SELECT } from './tenant.service';
import { DEFAULT_HOME_LAYOUT } from './home-layout';
import { IntakeService } from '../intake/intake.service';

function tenantService() {
const prisma: any = {
tenant: {
findUnique: vi.fn().mockResolvedValue({ id: 27n, slug: 'ada', subscriptionTier: 'PRO', subscriptionStatus: 'active' }),
update: vi.fn().mockImplementation(({ data }: any) => Promise.resolve({ id: 27n, ...data })),
},
};
return { prisma, service: new TenantService(prisma, { sendEmail: vi.fn() } as any) };
}

describe('practice homepage layout + reviews switch', () => {
it('public select includes the new fields', () => {
expect(PUBLIC_TENANT_SELECT).toMatchObject({ homeLayoutKey: true, showReviewsOnHome: true, homeHeroImageUrl: true });
});

it('defaults to classic and accepts classic and a known layout with the reviews switch', async () => {
const { service, prisma } = tenantService();
expect(DEFAULT_HOME_LAYOUT).toBe('classic');
await service.updateTenantBrand(27n, { homeLayoutKey: 'classic', showReviewsOnHome: true });
expect(prisma.tenant.update.mock.calls[0][0].data).toMatchObject({ homeLayoutKey: 'classic', showReviewsOnHome: true });
await service.updateTenantBrand(27n, { homeLayoutKey: 'team' });
expect(prisma.tenant.update.mock.calls[1][0].data).toMatchObject({ homeLayoutKey: 'team' });
});

it('rejects an unknown layout', async () => {
const { service, prisma } = tenantService();
await expect(service.updateTenantBrand(27n, { homeLayoutKey: 'fancy' })).rejects.toBeInstanceOf(BadRequestException);
expect(prisma.tenant.update).not.toHaveBeenCalled();
});

it('rejects a non-boolean reviews switch', async () => {
const { service } = tenantService();
await expect(service.updateTenantBrand(27n, { showReviewsOnHome: 'yes' as any })).rejects.toBeInstanceOf(BadRequestException);
});

it('accepts a hosted hero image and rejects an insecure one', async () => {
const { service, prisma } = tenantService();
await service.updateTenantBrand(27n, { homeHeroImageUrl: 'https://cdn.example.com/hero.jpg' });
expect(prisma.tenant.update.mock.calls[0][0].data.homeHeroImageUrl).toBe('https://cdn.example.com/hero.jpg');
await expect(service.updateTenantBrand(27n, { homeHeroImageUrl: 'http://insecure.example.com/hero.jpg' })).rejects.toBeInstanceOf(BadRequestException);
});
});

describe('published reviews are hidden until switched on', () => {
function intake(show: boolean) {
const prisma: any = {
tenant: { findUnique: vi.fn().mockResolvedValue({ showReviewsOnHome: show }) },
universalFormSubmission: { findMany: vi.fn().mockResolvedValue([{ id: 1n, tenantId: 27n, clientProfileId: 9n, status: 'PUBLISHED', targetType: 'REVIEW', publishedAt: new Date(), createdAt: new Date(), answersJson: { r: '5', t: 'Great care.' }, form: { schemaJson: [{ id: 'r', type: 'rating', label: 'Rating' }, { id: 't', type: 'textarea', label: 'Review' }], reviewerDisplayMode: 'FIRST_NAME' } }]) },
profile: { findMany: vi.fn().mockResolvedValue([{ id: 9n, firstName: 'Ada', lastName: 'Okafor' }]) },
};
return { prisma, service: new IntakeService(prisma) };
}

it('returns empty when the switch is off, even with published reviews', async () => {
const { service, prisma } = intake(false);
await expect(service.getPublishedReviews(27n)).resolves.toEqual({ averageRating: null, count: 0, reviews: [] });
expect(prisma.universalFormSubmission.findMany).not.toHaveBeenCalled();
});

it('returns published reviews when the switch is on', async () => {
const { service } = intake(true);
const out = await service.getPublishedReviews(27n);
expect(out.count).toBeGreaterThan(0);
});
});
