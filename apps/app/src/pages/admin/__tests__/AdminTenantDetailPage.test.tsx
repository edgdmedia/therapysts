import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import React from 'react';
import { SWRConfig } from 'swr';
import { Routes, Route } from 'react-router-dom';
import { cleanup, fireEvent, renderWithApp, screen, waitFor } from '../../../test/renderWithApp';

const get = vi.fn();
const patch = vi.fn();
const post = vi.fn();
vi.mock('../../../utils/apiClient', async (importOriginal) => {
const real = await importOriginal<typeof import('../../../utils/apiClient')>();
return {
...real,
api: {
...real.api,
get: (...a: unknown[]) => get(...a),
patch: (...a: unknown[]) => patch(...a),
post: (...a: unknown[]) => post(...a),
},
};
});
const { AdminTenantDetailPage } = await import('../AdminTenantDetailPage');

function detail(over: Record<string, unknown> = {}) {
return {
id: '4',
name: 'Calm Clinic',
slug: 'calm',
customDomain: null,
category: null,
city: 'Lagos',
address: '12 Palm Avenue',
publicEmail: 'hello@calm.example',
publicPhone: '0800 000 0000',
subscriptionTier: 'PRO',
subscriptionStatus: 'active',
complimentaryReason: null,
complimentaryUntil: null,
ecosystemIntegrationEnabled: false,
isActive: true,
primaryColor: '#0F3A53',
secondaryColor: '#000000',
createdAt: '2026-09-01T10:00:00Z',
clients: 11,
bookings: 22,
services: 3,
revenueKobo: 100000,
staff: [{ id: 's1', name: 'Ada Obi', email: 'ada@calm.example', role: 'OWNER', status: 'active', avatarUrl: null, publicProfile: { handle: 'ada-obi', status: 'PUBLISHED' } }],
recentClients: [{ id: 'c1', name: 'Bola A.', email: 'bola@example.com', status: 'active' }],
recentBookings: [{ id: 'b1', client: 'Bola A.', service: 'Therapy', status: 'CONFIRMED', startsAt: '2026-12-07T09:00:00Z' }],
...over,
};
}

function renderPage() {
return renderWithApp(
<SWRConfig value={{ fetcher: (key: string) => get(key), provider: () => new Map(), dedupingInterval: 0, shouldRetryOnError: false }}>
<Routes>
<Route path="/admin/tenants/:id" element={<AdminTenantDetailPage />} />
</Routes>
</SWRConfig>,
{ route: '/admin/tenants/4' },
);
}

beforeEach(() => {
get.mockReset();
patch.mockReset();
post.mockReset();
get.mockResolvedValue(detail());
patch.mockResolvedValue({ id: '4', isActive: false, ecosystemIntegrationEnabled: true });
vi.spyOn(window, 'confirm').mockReturnValue(true);
});
afterEach(() => {
cleanup();
vi.restoreAllMocks();
});

describe('practice page in the console', () => {
it('shows the practice, its people and its recent bookings', async () => {
renderPage();
expect(await screen.findByRole('heading', { name: 'Calm Clinic' })).toBeTruthy();
expect(get).toHaveBeenCalledWith('/v1/admin/tenants/4');
expect(screen.getByRole('link', { name: 'Tenants' }).getAttribute('href')).toBe('/admin/tenants');
expect(screen.getByText(/Joined.*2026/)).toBeTruthy();
expect(screen.getByText('hello@calm.example')).toBeTruthy();
expect(screen.getByText('0800 000 0000')).toBeTruthy();
expect(screen.getByText('Lagos, 12 Palm Avenue')).toBeTruthy();
expect(screen.getByText(/Staff \(1\)/)).toBeTruthy();
expect(screen.getByText('Ada Obi')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'therapysts.com/ada-obi' }).getAttribute('href')).toBe('https://therapysts.com/ada-obi');
expect(screen.getByText(/Recent clients \(1\)/)).toBeTruthy();
expect(screen.getAllByText('Bola A.').length).toBeGreaterThan(0);
expect(screen.getByText(/Recent bookings \(1\)/)).toBeTruthy();
expect(screen.getByText('Therapy')).toBeTruthy();
expect(screen.getAllByText('Pro').length).toBeGreaterThan(0);
});

it('shows the empty lists when the practice has no people or bookings yet', async () => {
get.mockResolvedValue(detail({ staff: [], recentClients: [], recentBookings: [] }));
renderPage();
expect(await screen.findByText('No staff members yet.')).toBeTruthy();
expect(screen.getByText('No clients yet.')).toBeTruthy();
expect(screen.getByText('No bookings yet.')).toBeTruthy();
});

it('pauses and reactivates the practice', async () => {
patch.mockResolvedValueOnce({ id: '4', isActive: false }).mockResolvedValueOnce({ id: '4', isActive: true });
renderPage();
fireEvent.click(await screen.findByRole('button', { name: 'Pause practice' }));
await waitFor(() => expect(patch).toHaveBeenCalledWith('/v1/admin/tenants/4', { isActive: false }));
fireEvent.click(await screen.findByRole('button', { name: 'Activate practice' }));
await waitFor(() => expect(patch).toHaveBeenCalledWith('/v1/admin/tenants/4', { isActive: true }));
});

it('keeps the practice active and explains when pausing is refused', async () => {
patch.mockRejectedValue(new Error('Only a platform admin can pause a practice.'));
renderPage();
fireEvent.click(await screen.findByRole('button', { name: 'Pause practice' }));
expect((await screen.findAllByText('Only a platform admin can pause a practice.')).length).toBeGreaterThan(0);
expect(screen.getByRole('button', { name: 'Pause practice' })).toBeTruthy();
});

it('links the practice to the Suite only after confirming', async () => {
vi.spyOn(window, 'confirm').mockReturnValue(false);
renderPage();
const toggle = await screen.findByRole('switch', { name: 'Unclutter Suite integration' });
expect(toggle.getAttribute('aria-checked')).toBe('false');
fireEvent.click(toggle);
expect(patch).not.toHaveBeenCalled();

vi.spyOn(window, 'confirm').mockReturnValue(true);
patch.mockResolvedValue({ id: '4', ecosystemIntegrationEnabled: true });
fireEvent.click(toggle);
await waitFor(() => expect(patch).toHaveBeenCalledWith('/v1/admin/tenants/4', { ecosystemIntegrationEnabled: true }));
await waitFor(() => expect(screen.getByRole('switch', { name: 'Unclutter Suite integration' }).getAttribute('aria-checked')).toBe('true'));
expect(screen.getByText(/On\. Journal can send clients/)).toBeTruthy();
});

it('sets a complimentary plan for the practice', async () => {
post.mockResolvedValue({
subscriptionTier: 'CLINIC',
subscriptionStatus: null,
complimentaryReason: 'INVITE_CODE',
complimentaryUntil: '2027-02-01T22:59:00.000Z',
});
renderPage();
await screen.findByRole('heading', { name: 'Calm Clinic' });
fireEvent.change(screen.getByLabelText('Plan'), { target: { value: 'CLINIC' } });
fireEvent.change(screen.getByLabelText('Free until'), { target: { value: '2027-02-01' } });
fireEvent.click(screen.getByRole('button', { name: 'Set plan' }));
await waitFor(() =>
expect(post).toHaveBeenCalledWith('/v1/admin/tenants/4/complimentary', {
tier: 'CLINIC',
reason: 'INVITE_CODE',
until: '2027-02-01T22:59:00.000Z',
}),
);
expect((await screen.findAllByText(/Clinic, complimentary until/)).length).toBeGreaterThan(0);
});
});
