import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import React from 'react';
import { SWRConfig } from 'swr';
import { cleanup, renderWithApp, screen } from '../../../test/renderWithApp';

const get = vi.fn();
vi.mock('../../../utils/apiClient', async (importOriginal) => {
const real = await importOriginal<typeof import('../../../utils/apiClient')>();
return { ...real, api: { ...real.api, get: (...a: unknown[]) => get(...a) } };
});
const { AdminComplimentaryPage } = await import('../AdminComplimentaryPage');

const rows = [
{
id: '1',
name: 'Calm Clinic',
slug: 'calm',
subscriptionTier: 'PRO',
subscriptionStatus: null,
complimentaryReason: 'MIGRATION',
complimentaryUntil: '2027-02-03T10:00:00Z',
},
{
id: '2',
name: 'Hope Centre',
slug: 'hope',
subscriptionTier: 'CLINIC',
subscriptionStatus: null,
complimentaryReason: 'INTERNAL',
complimentaryUntil: null,
},
];

function renderPage() {
return renderWithApp(
<SWRConfig value={{ fetcher: (key: string) => get(key), provider: () => new Map(), dedupingInterval: 0, shouldRetryOnError: false }}>
<AdminComplimentaryPage />
</SWRConfig>,
);
}

beforeEach(() => {
get.mockReset();
get.mockResolvedValue(rows);
});
afterEach(cleanup);

describe('complimentary plans', () => {
it('lists each practice on a complimentary plan and links to its page', async () => {
renderPage();
const calm = await screen.findByRole('link', { name: /Calm Clinic/ });
expect(get).toHaveBeenCalledWith('/v1/admin/complimentary-plans');
expect(calm.getAttribute('href')).toBe('/admin/tenants/1');
expect(screen.getByText('Pro, complimentary until 3 Feb 2027 (migration)')).toBeTruthy();
expect(screen.getByText('Clinic, complimentary with no end date (internal)')).toBeTruthy();
expect(screen.getByRole('link', { name: /Hope Centre/ }).getAttribute('href')).toBe('/admin/tenants/2');
});

it('says no practice has a complimentary plan when the list is empty', async () => {
get.mockResolvedValue([]);
renderPage();
expect(await screen.findByText('No practice has a complimentary plan.')).toBeTruthy();
expect(screen.queryByRole('link', { name: /Calm Clinic/ })).toBeNull();
});

it('shows the empty message instead of breaking when the list cannot load', async () => {
get.mockRejectedValue(new Error('The console is down.'));
renderPage();
expect(await screen.findByText('No practice has a complimentary plan.')).toBeTruthy();
expect(screen.getByRole('heading', { name: 'Complimentary plans' })).toBeTruthy();
});
});
