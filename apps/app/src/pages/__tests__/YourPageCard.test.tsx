import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import React from 'react';
import { cleanup, fireEvent, renderWithApp, screen, waitFor } from '../../test/renderWithApp';

/* The dashboard's reminders about the therapist's own page. The real dashboard; only the network is stubbed. */
const { ApiError } = await import('@therapysts/shared');
let own: () => Promise<unknown>;
let booking: { mode: string; deskReady: boolean };
let desk: boolean;
let brand: Record<string, unknown>;
const SUMMARY = { revenueThisMonthNaira: 0, monthlyRevenue: [], revenueChangePercent: null, scheduledSessionsCount: 0, totalClientsCount: 0, activeRosterCount: 1, upcomingSessions: [] };
const get = vi.fn(async (url: string): Promise<unknown> => {
  if (url === '/v1/practitioner-profile/me') return own();
  if (url === '/v1/practitioner-profile/me/checklist') return { blockers: [{ key: 'headline', message: 'Add a one-line headline' }, { key: 'languages', message: 'Choose at least one language' }] };
  if (url.startsWith('/v1/practitioner-profile/me/booking')) return booking;
  if (url === '/v1/tenant/entitlements') return { tier: 'STARTER', tierName: 'Starter', entitlements: { desk }, usage: {} };
  if (url === '/v1/tenant/brand') return brand;
  if (url === '/v1/consult/dashboard/summary') return SUMMARY;
  if (url === '/v1/tenant/notifications' || url.startsWith('/v1/consult/manual-payments')) return [];
  return {};
});
const put = vi.fn(async (_url: string, body: { mode: string }) => ({ ...booking, mode: body.mode }));
vi.mock('../../utils/apiClient', async (importOriginal) => {
  const real = await importOriginal<typeof import('../../utils/apiClient')>();
  return { ...real, api: { ...real.api, get: (u: string) => get(u), put: (u: string, b: any) => put(u, b), post: vi.fn(async () => ({})) } };
});
vi.mock('../../context/AuthContext', async (importOriginal) => {
  const real = await importOriginal<typeof import('../../context/AuthContext')>();
  const auth = { profile: { id: '55', type: 'therapist', role: 'OWNER', tenantId: '27', tenantSlug: 'ada', plan: 'PRO' }, refreshProfile: vi.fn() };
  return { ...real, useAuth: () => auth, useOptionalAuth: () => auth };
});
const { DashboardPage } = await import('../practice/DashboardPage');

const renderDashboard = () => renderWithApp(<DashboardPage sessions={[]} clients={[]} {...({} as any)} />);
const profile = (status: string) => async () => ({ id: '9', handle: 'ada-obi', status });
const draftCard = () => screen.queryByRole('heading', { name: "Your profile isn't live yet" });
const bookCard = () => screen.queryByRole('button', { name: 'Add a Book button' });
/** Every request the card could make has been answered. */
const settled = async () => {
  await waitFor(() => expect(get).toHaveBeenCalledWith('/v1/practitioner-profile/me'));
  await new Promise((r) => setTimeout(r, 30));
  expect(screen.getByLabelText('Your link', { selector: 'input' })).toBeTruthy();
};

beforeEach(() => {
  own = profile('DRAFT');
  booking = { mode: 'NONE', deskReady: true };
  desk = true;
  brand = { slug: 'ada', solo: true, share: { kind: 'PRACTICE' } };
  localStorage.clear();
  vi.clearAllMocks();
});
afterEach(cleanup);

describe("the dashboard and the therapist's own page", () => {
  it('reminds a therapist whose profile is a draft', async () => {
    renderDashboard();
    await waitFor(() => expect(draftCard()).toBeTruthy());
    expect(screen.getAllByRole('listitem').map((li) => li.textContent)).toEqual(expect.arrayContaining(['Add a one-line headline', 'Choose at least one language']));
    expect(screen.getByRole('link', { name: 'Finish my profile' }).getAttribute('href')).toBe('/dashboard/profile');
  });

  it('reminds a therapist in a clinic too', async () => {
    brand = { ...brand, solo: false };
    renderDashboard();
    await waitFor(() => expect(draftCard()).toBeTruthy());
  });

  it.each(['HIDDEN', 'SUSPENDED'])('says nothing when the profile is %s', async (status) => {
    own = profile(status);
    renderDashboard();
    await settled();
    expect(draftCard()).toBeNull();
    expect(bookCard()).toBeNull();
  });

  it('offers a Book button to a published profile without one', async () => {
    own = profile('PUBLISHED');
    renderDashboard();
    await waitFor(() => expect(bookCard()).toBeTruthy());
    fireEvent.click(bookCard()!);
    await waitFor(() => expect(put).toHaveBeenCalledWith('/v1/practitioner-profile/me/booking', { mode: 'DESK' }));
    await waitFor(() => expect(bookCard()).toBeNull());
  });

  it('stays hidden on this device after "Not now"', async () => {
    own = profile('PUBLISHED');
    renderDashboard();
    await waitFor(() => expect(bookCard()).toBeTruthy());
    fireEvent.click(screen.getByRole('button', { name: 'Not now' }));
    expect(bookCard()).toBeNull();
    cleanup();
    renderDashboard();
    await settled();
    expect(bookCard()).toBeNull();
    expect(put).not.toHaveBeenCalled();
  });

  it.each([
    ['booking is not ready', () => (booking = { mode: 'NONE', deskReady: false })],
    ['clients already book from it', () => (booking = { mode: 'DESK', deskReady: true })],
    ['the plan has no Desk', () => (desk = false)],
  ])('does not offer a Book button when %s', async (_why, arrange) => {
    own = profile('PUBLISHED');
    arrange();
    renderDashboard();
    await settled();
    expect(bookCard()).toBeNull();
  });

  it('shows nothing, and no error, to a receptionist', async () => {
    own = async () => {
      throw new ApiError('Forbidden', 403, null);
    };
    renderDashboard();
    await settled();
    expect(draftCard()).toBeNull();
    expect(bookCard()).toBeNull();
    expect(screen.queryByText('Forbidden')).toBeNull();
  });
});
