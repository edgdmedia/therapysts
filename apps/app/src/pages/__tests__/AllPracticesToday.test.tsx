import { afterEach, describe, expect, it, vi } from 'vitest';
import React from 'react';
import { cleanup, renderWithApp, screen, within } from '../../test/renderWithApp';

const apiGet = vi.fn();
vi.mock('../../utils/apiClient', () => ({ api: { get: (...a: unknown[]) => apiGet(...a), post: vi.fn(), patch: vi.fn(), put: vi.fn(), delete: vi.fn() } }));

const { AllPracticesToday } = await import('../practice/AllPracticesToday');

/**
 * A moment at 09:00 Africa/Lagos on a day offset from today. Lagos is UTC+1
 * all year (no DST), so the UTC instant of 09:00 there is always 08:00 UTC.
 * Built from the Lagos calendar day of "now", so the test is stable whatever
 * the runner's own time zone.
 */
const lagosAt = (dayOffset: number) => {
  const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Lagos', year: 'numeric', month: '2-digit', day: '2-digit' })
    .format(new Date(Date.now() + dayOffset * 86_400_000));
  const [y, m, d] = day.split('-').map(Number);
  return Date.UTC(y, m - 1, d, 8, 0);
};

/** One today at Calm Clinic, one also today at Harbor Health, one tomorrow. */
const ROWS = [
  {
    id: '101',
    startsAt: new Date(lagosAt(0) + 3_600_000).toISOString(),
    endsAt: new Date(lagosAt(0) + 2 * 3_600_000).toISOString(),
    status: 'CONFIRMED',
    client: { id: '40', name: 'Ada Ola' },
    serviceTitle: 'Individual Therapy',
    practice: { profileId: '20', name: 'Calm Clinic' },
  },
  {
    id: '103',
    startsAt: new Date(lagosAt(0) + 5 * 3_600_000).toISOString(),
    endsAt: new Date(lagosAt(0) + 6 * 3_600_000).toISOString(),
    status: 'CONFIRMED',
    client: { id: '42', name: 'Tunde Bello' },
    serviceTitle: 'Group Therapy',
    practice: { profileId: '21', name: 'Harbor Health' },
  },
  {
    id: '102',
    startsAt: new Date(lagosAt(1)).toISOString(),
    endsAt: new Date(lagosAt(1) + 3_600_000).toISOString(),
    status: 'PENDING',
    client: { id: '41', name: 'Bisi Ade' },
    serviceTitle: 'Couples Therapy',
    practice: { profileId: '21', name: 'Harbor Health' },
  },
];

afterEach(() => {
  cleanup();
  apiGet.mockReset();
});

const PRACTICES = [
  { profileId: '10', name: 'Ada Practice', slug: 'ada', logoUrl: null, role: 'OWNER', current: true },
  { profileId: '20', name: 'Calm Clinic', slug: 'calm', logoUrl: null, role: 'THERAPIST', current: false },
  { profileId: '30', name: 'Quiet Rooms', slug: 'quiet', logoUrl: null, role: 'THERAPIST', current: false },
];

const renderPage = (rows: unknown[] | Error = ROWS) => {
  apiGet.mockImplementation((url: string) =>
    url === '/v1/auth/practices'
      ? Promise.resolve(PRACTICES)
      : rows instanceof Error ? Promise.reject(rows) : Promise.resolve(rows),
  );
  return renderWithApp(<AllPracticesToday />, { route: '/dashboard' });
};

describe('AllPracticesToday', () => {
  it('asks for my upcoming sessions at every practice', async () => {
    renderPage();
    await screen.findByRole('link', { name: /Ada Ola/ });
    expect(apiGet).toHaveBeenCalledWith('/v1/consult/me/sessions?status=upcoming');
  });

  it('lists every practice, a quiet one too, with a way into it', async () => {
    renderPage();
    const quiet = await screen.findByRole('link', { name: 'Open Quiet Rooms' });
    expect(quiet.getAttribute('href')).toBe('/dashboard?practice=30');
    expect(quiet.parentElement?.textContent).toContain('0 sessions in the next 7 days');
  });

  it('shows placeholders while the sessions load', async () => {
    const { container } = renderPage();
    expect(container.querySelectorAll('[data-skeleton]').length).toBeGreaterThan(0);
    expect(await screen.findByRole('link', { name: /Ada Ola/ })).toBeTruthy();
  });

  it('lists today at every practice and links through each practice', async () => {
    renderPage();
    const today = await screen.findByRole('link', { name: /Ada Ola/ });
    expect(today.getAttribute('href')).toBe('/dashboard/sessions/101?practice=20');
    expect(within(today).getByText('Ada Ola')).toBeTruthy();
    expect(within(today).getByText('Individual Therapy')).toBeTruthy();
    expect(within(today).getByText('Calm Clinic')).toBeTruthy();
    expect(within(today).getByText(/^\d{2}:\d{2}$/)).toBeTruthy();
  });

  it('shows the coming up days ahead, with the practice named', async () => {
    renderPage();
    const ahead = await screen.findByRole('link', { name: /Bisi Ade/ });
    expect(ahead.getAttribute('href')).toBe('/dashboard/sessions/102?practice=21');
    expect(within(ahead).getByText('Bisi Ade')).toBeTruthy();
    expect(within(ahead).getByText('Couples Therapy')).toBeTruthy();
    expect(within(ahead).getByText('Harbor Health')).toBeTruthy();
    expect(within(ahead).getByText(/\d{2}:\d{2}/)).toBeTruthy();
  });

  it('counts the next 7 days per practice and links to each practice', async () => {
    renderPage();
    const calm = await screen.findByRole('link', { name: 'Open Calm Clinic' });
    expect(calm.getAttribute('href')).toBe('/dashboard?practice=20');
    const harbor = screen.getByRole('link', { name: 'Open Harbor Health' });
    expect(harbor.getAttribute('href')).toBe('/dashboard?practice=21');
    expect(screen.getByText(/1 session in the next 7 days/)).toBeTruthy();
    expect(screen.getByText(/2 sessions in the next 7 days/)).toBeTruthy();
  });

  it('says so when today and the week ahead are empty', async () => {
    renderPage([]);
    expect(await screen.findByText('No sessions today.')).toBeTruthy();
    expect(screen.getByText('Nothing booked yet.')).toBeTruthy();
    // Every practice still has its way in.
    expect(screen.getAllByRole('link', { name: /^Open / })).toHaveLength(3);
  });

  it('offers a refresh when the sessions cannot load', async () => {
    renderPage(new Error('offline'));
    expect(await screen.findByText("We couldn't load your sessions. Please refresh.")).toBeTruthy();
    expect(screen.queryByText('TODAY')).toBeNull();
  });
});
