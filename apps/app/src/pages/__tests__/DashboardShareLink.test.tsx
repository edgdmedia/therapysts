import { afterEach, describe, expect, it, vi } from 'vitest';
import React from 'react';
import { cleanup, fireEvent, renderWithApp, screen, waitFor } from '../../test/renderWithApp';

/* The dashboard shows one link to share: real page, only the network stubbed. */
let brand: Record<string, unknown> = {};
const get = vi.fn(async (url: string) => {
  if (url === '/v1/tenant/brand') return brand;
  if (url === '/v1/tenant/notifications' || url.startsWith('/v1/consult/manual-payments')) return [];
  if (url === '/v1/consult/dashboard/summary') return { revenueThisMonthNaira: 0, monthlyRevenue: [], revenueChangePercent: null, scheduledSessionsCount: 0, totalClientsCount: 0, activeRosterCount: 1, upcomingSessions: [] };
  return {};
});
vi.mock('../../utils/apiClient', async (importOriginal) => {
  const real = await importOriginal<typeof import('../../utils/apiClient')>();
  return { ...real, api: { ...real.api, get: (u: string) => get(u), post: vi.fn(async () => ({})) } };
});
vi.mock('../../context/AuthContext', async (importOriginal) => {
  const real = await importOriginal<typeof import('../../context/AuthContext')>();
  return { ...real, useAuth: () => ({ profile: { id: '55', type: 'therapist', role: 'OWNER', tenantId: '27', tenantSlug: 'ada', plan: 'PRO' }, refreshProfile: vi.fn() }) };
});
const { practiceBookingUrl } = await import('../../utils/apiClient');
const { DashboardPage } = await import('../practice/DashboardPage');

const field = () => screen.getByLabelText('Your link', { selector: 'input' }) as HTMLInputElement;
const renderDashboard = () => renderWithApp(<DashboardPage sessions={[]} clients={[]} {...({} as any)} />);

afterEach(cleanup);

describe('the link on the dashboard', () => {
  it('shows and copies the profile link for a solo therapist, with a way straight to booking', async () => {
    const writeText = vi.fn();
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    brand = { slug: 'ada', share: { kind: 'PROFILE', handle: 'ada-obi' } };
    renderDashboard();
    await waitFor(() => expect(field().value).toBe('https://therapysts.com/ada-obi'));
    fireEvent.click(screen.getByRole('button', { name: 'Copy your link' }));
    expect(writeText).toHaveBeenCalledWith('https://therapysts.com/ada-obi');
    expect(screen.getByRole('link', { name: 'Straight to booking' }).getAttribute('href')).toBe(`${practiceBookingUrl('ada')}/book`);
  });

  it('shows the practice address for a clinic', async () => {
    brand = { slug: 'ada', customDomain: 'calm.ng', customDomainStatus: 'ACTIVE', share: { kind: 'PRACTICE' } };
    renderDashboard();
    await waitFor(() => expect(field().value).toBe('https://calm.ng'));
  });
});
