import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import React from 'react';
import { SWRConfig } from 'swr';
import { cleanup, fireEvent, renderWithApp, screen, waitFor, within } from '../../../test/renderWithApp';

const get = vi.fn();
const patch = vi.fn();
vi.mock('../../../utils/apiClient', async (importOriginal) => {
const real = await importOriginal<typeof import('../../../utils/apiClient')>();
return {
...real,
api: {
...real.api,
get: (...a: unknown[]) => get(...a),
patch: (...a: unknown[]) => patch(...a),
},
};
});
const { AdminTenantsPage } = await import('../AdminTenantsPage');

function tenant(id: string, name: string, slug: string, isActive: boolean) {
return {
id,
name,
slug,
customDomain: null,
category: null,
city: null,
subscriptionTier: 'STARTER',
isActive,
primaryColor: '#0F3A53',
secondaryColor: '#000000',
createdAt: '2026-09-01T10:00:00Z',
clients: 5,
bookings: 9,
services: 2,
revenueKobo: 50000,
publicProfiles: [{ handle: `${slug}-ada`, status: isActive ? 'PUBLISHED' : 'DRAFT' }],
};
}

const calm = tenant('1', 'Calm Clinic', 'calm', true);
const hope = tenant('2', 'Hope Centre', 'hope', false);

function renderPage() {
return renderWithApp(
<SWRConfig value={{ fetcher: (key: string) => get(key), provider: () => new Map(), dedupingInterval: 0, shouldRetryOnError: false }}>
<AdminTenantsPage />
</SWRConfig>,
);
}

beforeEach(() => {
get.mockReset();
patch.mockReset();
get.mockResolvedValue([calm, hope]);
patch.mockResolvedValue({ id: '1', isActive: false });
});
afterEach(cleanup);

describe('tenants in the console', () => {
it('lists every practice and links each one to its page', async () => {
renderPage();
const calmLink = await screen.findByRole('link', { name: /Calm Clinic/ });
expect(get).toHaveBeenCalledWith('/v1/admin/tenants');
expect(calmLink.getAttribute('href')).toBe('/admin/tenants/1');
expect(within(calmLink.closest('tr') as HTMLElement).getByText('₦500')).toBeTruthy();
expect(screen.getByRole('link', { name: /Hope Centre/ }).getAttribute('href')).toBe('/admin/tenants/2');
expect(screen.getAllByRole('button', { name: 'Pause' })).toHaveLength(1);
expect(screen.getByRole('button', { name: 'Activate' })).toBeTruthy();
});

it('narrows the list as you search by name or address', async () => {
renderPage();
await screen.findByRole('link', { name: /Calm Clinic/ });
fireEvent.change(screen.getByPlaceholderText('Search practices or profiles…'), { target: { value: 'hope' } });
expect(screen.queryByRole('link', { name: /Calm Clinic/ })).toBeNull();
expect(screen.getByRole('link', { name: /Hope Centre/ })).toBeTruthy();
fireEvent.change(screen.getByPlaceholderText('Search practices or profiles…'), { target: { value: 'no such practice' } });
expect(await screen.findByText('No practices found')).toBeTruthy();
expect(screen.getByText('Try a different search term.')).toBeTruthy();
});

it('shows profile addresses, links only live ones, and finds a practice by profile', async () => {
  renderPage();
  const live = await screen.findByRole('link', { name: 'therapysts.com/calm-ada' });
  expect(live.getAttribute('href')).toBe('https://therapysts.com/calm-ada');
  expect(screen.getByText('therapysts.com/hope-ada · Draft').closest('a')).toBeNull();
  fireEvent.change(screen.getByPlaceholderText('Search practices or profiles…'), { target: { value: 'hope-ada' } });
  expect(screen.queryByRole('link', { name: /Calm Clinic/ })).toBeNull();
  expect(screen.getByRole('link', { name: /Hope Centre/ })).toBeTruthy();
});

it('pauses an active practice', async () => {
renderPage();
await screen.findByRole('link', { name: /Calm Clinic/ });
fireEvent.click(screen.getByRole('button', { name: 'Pause' }));
await waitFor(() => expect(patch).toHaveBeenCalledWith('/v1/admin/tenants/1', { isActive: false }));
await waitFor(() => expect(screen.getAllByRole('button', { name: 'Activate' })).toHaveLength(2));
});

it('explains when pausing is refused and offers the same action again', async () => {
patch.mockRejectedValue(new Error('The practice could not be paused.'));
renderPage();
await screen.findByRole('link', { name: /Calm Clinic/ });
fireEvent.click(screen.getByRole('button', { name: 'Pause' }));
expect((await screen.findAllByText('The practice could not be paused.')).length).toBeGreaterThan(0);
expect(screen.getByRole('button', { name: 'Pause' })).toBeTruthy();
});

it('says practices will appear here once any onboard', async () => {
get.mockResolvedValue([]);
renderPage();
expect(await screen.findByText('No practices found')).toBeTruthy();
expect(screen.getByText('Tenants will appear here once they onboard.')).toBeTruthy();
});
});
