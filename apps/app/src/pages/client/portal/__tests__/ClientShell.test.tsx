import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import React, { useSyncExternalStore } from 'react';
import { act } from 'react';
import { Route, Routes } from 'react-router-dom';
import { renderWithApp, screen, waitFor, cleanup } from '../../../../test/renderWithApp';

const apiGet = vi.fn();
let hostSlug: string | null = null;
let tenantSlug: string | undefined;
const switchClientPractice = vi.fn();
const replace = vi.fn();
vi.mock('../../../../utils/apiClient', () => ({
  getSubdomainTenantSlug: () => hostSlug,
  api: { get: (...a: unknown[]) => apiGet(...a), post: vi.fn(), patch: vi.fn(), baseUrl: '' },
  getBookingUrl: (slug: string) => `https://${slug}.unclutterdesk.com`,
  getAppType: () => 'booking',
  TENANT_SLUG: 'dr-smith',
  API_BASE: '',
}));

let signedIn = true;
const listeners = new Set<() => void>();
const setSignedIn = (v: boolean) => { signedIn = v; listeners.forEach((l) => l()); };
vi.mock('../../../../context/AuthContext', () => ({
  useAuth: () => {
    const on = useSyncExternalStore((l) => { listeners.add(l); return () => { listeners.delete(l); }; }, () => signedIn);
    return on
      ? { isAuthenticated: true, profile: { email: 'ada@example.com', type: 'user', firstName: 'Ada', tenantSlug }, logout: vi.fn(), switchClientPractice }
      : { isAuthenticated: false, profile: null, logout: vi.fn() };
  },
}));

const { ClientShell } = await import('../../../../components/shell/ClientShell');
const { usePortalData } = await import('../PortalDataContext');

function Probe() {
  const { portal } = usePortalData();
  return <p>{portal.upcoming.length} upcoming</p>;
}

function mockRoutes() {
  apiGet.mockImplementation((path: string) => {
    if (path === '/v1/consult/portal') return Promise.resolve({ clientName: 'Ada Obi', upcoming: [{ id: '9' }], past: [] });
    if (path === '/v1/intake/mine/forms') return Promise.resolve([{ id: '1' }, { id: '2' }]);
    return Promise.resolve([]);
  });
}

beforeEach(() => { apiGet.mockReset(); mockRoutes(); });
afterEach(() => { cleanup(); signedIn = true; hostSlug = null; tenantSlug = undefined; switchClientPractice.mockReset(); replace.mockReset(); });

const renderAt = (path: string) =>
  renderWithApp(
    <Routes><Route path="/portal/*" element={<ClientShell><Probe /></ClientShell>} /></Routes>,
    { route: path },
  );

describe('ClientShell', () => {
  it('shows the five menu items, the bell and the shared data', async () => {
    renderAt('/portal');
    for (const label of ['Home', 'Sessions', 'Forms & assessments', 'Payments', 'My details']) {
      expect((await screen.findAllByRole('link', { name: new RegExp(label) })).length).toBeGreaterThan(0);
    }
    expect(screen.getByRole('button', { name: /Notifications/ })).toBeTruthy();
    expect(await screen.findByText('1 upcoming')).toBeTruthy();
  });

  it('loads the portal once, not once per page', async () => {
    renderAt('/portal/payments');
    await screen.findByText('1 upcoming');
    expect(apiGet.mock.calls.filter(([p]) => p === '/v1/consult/portal')).toHaveLength(1);
  });

  it('drops the frame and the data together when the person is signed out (Review Focus 1)', async () => {
    renderAt('/portal/payments');
    await screen.findByText('1 upcoming');
    act(() => setSignedIn(false));
    await waitFor(() => expect(screen.queryByText('1 upcoming')).toBeNull());
    expect(screen.queryByRole('link', { name: /My details/ })).toBeNull();
    expect(screen.getByText(/Welcome to/)).toBeTruthy();
    expect(screen.getByText(/only shown once you are signed in/)).toBeTruthy();
  });

  describe("signed in for one practice, on another practice's address", () => {
    it('moves into this practice when the client is one here too, never showing the other practice\'s sessions', async () => {
      hostSlug = 'hope';
      tenantSlug = 'calm';
      apiGet.mockImplementation((path: string) =>
        Promise.resolve(path === '/v1/consult/portal/all' ? [{ profileId: '2', slug: 'hope', name: 'Hope' }, { profileId: '1', slug: 'calm', name: 'Calm' }] : []),
      );
      renderAt('/portal');
      expect(screen.getByText('Opening your portal…')).toBeTruthy();
      await waitFor(() => expect(switchClientPractice).toHaveBeenCalledWith('2'));
      expect(apiGet.mock.calls.some(([p]) => p === '/v1/consult/portal')).toBe(false);
    });

    it('goes back to their own portal when they are not a client here', async () => {
      hostSlug = 'hope';
      tenantSlug = 'calm';
      Object.defineProperty(window, 'location', { value: { ...window.location, replace }, configurable: true });
      apiGet.mockImplementation((path: string) => Promise.resolve(path === '/v1/consult/portal/all' ? [{ profileId: '1', slug: 'calm', name: 'Calm' }] : []));
      renderAt('/portal');
      await waitFor(() => expect(replace).toHaveBeenCalledWith('https://calm.unclutterdesk.com/portal'));
      expect(switchClientPractice).not.toHaveBeenCalled();
    });
  });
});
