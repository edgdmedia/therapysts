import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import React from 'react';
import { SWRConfig } from 'swr';
import { cleanup, renderWithApp, screen, within } from '../../../test/renderWithApp';

const get = vi.fn();
vi.mock('../../../utils/apiClient', async (importOriginal) => {
const real = await importOriginal<typeof import('../../../utils/apiClient')>();
return { ...real, api: { ...real.api, get: (...a: unknown[]) => get(...a) } };
});
const { AdminOverviewPage } = await import('../AdminOverviewPage');

const stats = {
tenants: 3,
activeTenants: 2,
staffCount: 12,
clientCount: 34,
bookings: 56,
forms: 7,
users: 90,
revenueKobo: 250000,
};

function tenant(id: string, name: string, slug: string, isActive: boolean) {
return {
id,
name,
slug,
customDomain: null,
category: null,
city: null,
subscriptionTier: 'PRO',
isActive,
primaryColor: '#0F3A53',
secondaryColor: '#000000',
createdAt: '2026-09-01T10:00:00Z',
clients: 11,
bookings: 22,
services: 3,
revenueKobo: 100000,
};
}

function renderPage() {
return renderWithApp(
<SWRConfig value={{ fetcher: (key: string) => get(key), provider: () => new Map(), dedupingInterval: 0, shouldRetryOnError: false }}>
<AdminOverviewPage />
</SWRConfig>,
);
}

beforeEach(() => {
get.mockReset();
get.mockImplementation(async (url: string) =>
url === '/v1/admin/stats' ? stats : [tenant('1', 'Calm Clinic', 'calm', true), tenant('2', 'Hope Centre', 'hope', false)],
);
});
afterEach(cleanup);

describe('admin overview', () => {
it('shows the platform totals and the recent tenants from the API', async () => {
renderPage();
expect(await screen.findByText('1 of 2 tenants active')).toBeTruthy();
expect(screen.getAllByText('Active tenants').length).toBeGreaterThan(0);
expect(screen.getByText('90')).toBeTruthy();
expect(screen.getByText('₦2,500')).toBeTruthy();
expect(screen.getByText(/Across 56 bookings/)).toBeTruthy();

const calm = screen.getByRole('link', { name: /Calm Clinic/ });
expect(calm.getAttribute('href')).toBe('/admin/tenants/1');
const row = calm.closest('tr') as HTMLElement;
expect(within(row).getByText('11')).toBeTruthy();
expect(within(row).getByText('22')).toBeTruthy();
expect(within(row).getByText('₦1,000')).toBeTruthy();
expect(within(row).getByText('Active')).toBeTruthy();
expect(within(row).getByText(/Sep.*2026/)).toBeTruthy();
expect(screen.getByRole('link', { name: /Hope Centre/ })).toBeTruthy();
expect(screen.getByRole('link', { name: /View all/ }).getAttribute('href')).toBe('/admin/tenants');
});

it('shows why the statistics could not load instead of breaking', async () => {
get.mockImplementation(async (url: string) => {
if (url === '/v1/admin/stats') throw new Error('The statistics service is down.');
return [tenant('1', 'Calm Clinic', 'calm', true)];
});
renderPage();
expect(await screen.findByText(/Could not load platform statistics: The statistics service is down\./)).toBeTruthy();
expect(screen.getByRole('link', { name: /Calm Clinic/ })).toBeTruthy();
});

it('shows no tenant rows when there are no practices yet', async () => {
get.mockImplementation(async (url: string) => (url === '/v1/admin/stats' ? stats : []));
renderPage();
expect(await screen.findByText('0 of 0 tenants active')).toBeTruthy();
expect(screen.queryByRole('link', { name: /Calm Clinic/ })).toBeNull();
});
});
