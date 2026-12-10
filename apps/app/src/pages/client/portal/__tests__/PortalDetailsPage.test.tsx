import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import React from 'react';
import { Route, Routes } from 'react-router-dom';
import { fireEvent, renderWithApp, screen, waitFor, cleanup } from '../../../../test/renderWithApp';

const apiPost = vi.fn();
const logout = vi.hoisted(() => vi.fn());
const authState = vi.hoisted(() => ({
  isAuthenticated: true as boolean,
  profile: { email: 'ada@example.com', type: 'user', firstName: 'Ada', lastName: 'Obi' } as Record<string, string> | null,
}));
vi.mock('../../../../utils/apiClient', () => ({
  getSubdomainTenantSlug: () => null,
  api: {
    get: vi.fn().mockResolvedValue([]),
    post: (...a: unknown[]) => apiPost(...a),
    put: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
    baseUrl: '',
  },
  apiRequest: vi.fn(),
  getBookingUrl: (slug: string) => `https://${slug}.unclutterdesk.com`,
  getAppType: () => 'booking',
  TENANT_SLUG: 'dr-smith',
  API_BASE: '',
}));
vi.mock('../../../../context/AuthContext', () => ({
  useAuth: () => ({ isAuthenticated: authState.isAuthenticated, profile: authState.profile, logout }),
  useOptionalAuth: () => ({ isAuthenticated: authState.isAuthenticated, profile: authState.profile, logout }),
}));

const { PortalDetailsPage } = await import('../PortalDetailsPage');

function renderDetails() {
  return renderWithApp(
    <Routes>
      <Route path="/portal/details" element={<PortalDetailsPage />} />
      <Route path="/portal" element={<p>portal home</p>} />
    </Routes>,
    { route: '/portal/details' },
  );
}

beforeEach(() => {
  apiPost.mockReset();
  logout.mockReset();
  logout.mockResolvedValue(undefined);
  authState.isAuthenticated = true;
  authState.profile = { email: 'ada@example.com', type: 'user', firstName: 'Ada', lastName: 'Obi' };
});
afterEach(cleanup);

describe('my details', () => {
  it('shows who she is signed in as, her platform defaults and notifications', async () => {
    renderDetails();
    expect(await screen.findByText('Ada Obi')).toBeTruthy();
    expect(screen.getAllByText('ada@example.com').length).toBeGreaterThan(0);
    expect(screen.getByDisplayValue('NGN - Nigerian Naira')).toBeTruthy();
    expect((screen.getByDisplayValue('NGN - Nigerian Naira') as HTMLSelectElement).disabled).toBe(true);
    expect(screen.getByDisplayValue('DD/MM/YYYY, 12-hour')).toBeTruthy();
    expect(screen.getByDisplayValue('English (UK)')).toBeTruthy();
    expect(await screen.findByText('Notifications on this device')).toBeTruthy();
  });

  it('falls back to her email when she has no name on the profile', async () => {
    authState.profile = { email: 'ada@example.com', type: 'user', firstName: '', lastName: '' };
    renderDetails();
    expect((await screen.findAllByText('ada@example.com')).length).toBeGreaterThan(1);
  });

  it('shows a dash instead of a name when signed out', async () => {
    authState.isAuthenticated = false;
    authState.profile = null;
    renderDetails();
    expect(await screen.findByRole('button', { name: /sign out/i })).toBeTruthy();
    expect(screen.getAllByText('—').length).toBeGreaterThan(0);
  });

  it('signs out and goes back to the portal home', async () => {
    renderDetails();
    fireEvent.click(await screen.findByRole('button', { name: /sign out/i }));
    expect(await screen.findByText('portal home')).toBeTruthy();
    expect(logout).toHaveBeenCalledTimes(1);
  });

  it('explains deleting the account before asking for the password', async () => {
    renderDetails();
    fireEvent.click(await screen.findByRole('button', { name: 'Delete my account…' }));
    expect(await screen.findByText(/What goes now:/)).toBeTruthy();
    expect(screen.getByText(/Cancel any booked sessions first/)).toBeTruthy();
    expect(screen.getByLabelText('Your password')).toBeTruthy();
  });

  it('asks for the password again and explains when deleting fails', async () => {
    apiPost.mockRejectedValue(new Error('That password is not right.'));
    renderDetails();
    fireEvent.click(await screen.findByRole('button', { name: 'Delete my account…' }));
    fireEvent.change(await screen.findByLabelText('Your password'), { target: { value: 'wrong-password' } });
    fireEvent.click(screen.getByRole('button', { name: 'Delete my account for good' }));
    expect((await screen.findByRole('alert')).textContent).toBe('That password is not right.');
    await waitFor(() => expect(apiPost).toHaveBeenCalledWith('/v1/privacy/me/delete-account', { password: 'wrong-password' }));
    // The details page itself is still there underneath the failed attempt.
    expect(screen.getByText('Ada Obi')).toBeTruthy();
  });

  it('lets her keep her account from the delete form', async () => {
    renderDetails();
    fireEvent.click(await screen.findByRole('button', { name: 'Delete my account…' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Keep my account' }));
    expect(await screen.findByRole('button', { name: 'Delete my account…' })).toBeTruthy();
    expect(apiPost).not.toHaveBeenCalled();
  });
});
