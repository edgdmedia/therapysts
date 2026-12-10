import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import React from 'react';
import { cleanup, fireEvent, renderWithApp, screen, waitFor, within } from '../../test/renderWithApp';

const get = vi.fn();
const post = vi.fn();
vi.mock('../../utils/apiClient', async (importOriginal) => {
  const real = await importOriginal<typeof import('../../utils/apiClient')>();
  return { ...real, api: { ...real.api, get: (...a: unknown[]) => get(...a), post: (...a: unknown[]) => post(...a) } };
});
const switchPractice = vi.fn();
vi.mock('../../context/AuthContext', async (importOriginal) => {
  const real = await importOriginal<typeof import('../../context/AuthContext')>();
  return { ...real, useAuth: () => ({ profile: me, switchPractice }), useOptionalAuth: () => ({ profile: me, switchPractice }) };
});
const me = { id: '10', role: 'OWNER', practiceName: 'Ada Practice', permissions: ['clinical.record', 'sessions.view-all'] };
const { PracticeSwitcher } = await import('../../components/shell/PracticeSwitcher');
const { SessionsPage } = await import('../practice/SessionsPage');
const { PracticeShell } = await import('../../components/shell/PracticeShell');
const { samePageAt, practiceSections } = await import('../../components/shell/practiceNav');

const three = [
  { profileId: '10', name: 'Ada Practice', slug: 'ada', logoUrl: null, role: 'OWNER', current: true },
  { profileId: '20', name: 'Calm Clinic', slug: 'calm', logoUrl: null, role: 'THERAPIST', current: false },
  { profileId: '30', name: 'Hope Centre', slug: 'hope', logoUrl: null, role: 'THERAPIST', current: false },
];
const assign = vi.fn();

beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal('location', { ...window.location, assign, replace: assign, pathname: '/dashboard/schedule', search: '?view=week' });
});
afterEach(() => {
  cleanup();
  get.mockReset();
  post.mockReset();
  switchPractice.mockReset();
  assign.mockReset();
  vi.unstubAllGlobals();
});

describe('the practice switcher', () => {
  it('shows the practice and role, lists all practices, and moves into another', async () => {
    localStorage.setItem('therapysts:all-practices', '0');
    get.mockResolvedValue(three);
    switchPractice.mockResolvedValue({});
    renderWithApp(<PracticeSwitcher />);
    const trigger = await screen.findByRole('button', { name: /Practice: Ada Practice/ });
    expect(screen.getByText('Owner')).toBeTruthy();
    fireEvent.click(trigger);
    const menu = screen.getByRole('menu', { name: 'Your practices' });
    expect(within(menu).getAllByRole('menuitemradio').map((b) => b.getAttribute('aria-checked'))).toEqual(['false', 'true', 'false', 'false']);
    fireEvent.click(within(menu).getByRole('menuitemradio', { name: /Calm Clinic/ }));
    await waitFor(() => expect(switchPractice).toHaveBeenCalledWith('20'));
    expect(assign).toHaveBeenCalledWith('/dashboard/schedule?view=week');
  });

  it('remembers the list in this browser, so it opens at once next time', async () => {
    localStorage.setItem('therapysts:all-practices', '0');
    get.mockResolvedValue(three);
    renderWithApp(<PracticeSwitcher />);
    await screen.findByRole('button', { name: /Practice: Ada Practice/ });
    cleanup();
    let answer: (v: unknown) => void = () => undefined;
    get.mockReturnValue(new Promise((r) => (answer = r))); // the API is slow this time
    renderWithApp(<PracticeSwitcher />);
    expect(screen.getByRole('button', { name: /Practice: Ada Practice/ })).toBeTruthy();
    answer(three);
  });

  it('is just the practice name for someone in one practice', async () => {
    get.mockResolvedValue([three[0]]);
    renderWithApp(<PracticeSwitcher />);
    await waitFor(() => expect(get).toHaveBeenCalled());
    expect(screen.getByText('Ada Practice')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Switch practice/ })).toBeNull();
  });
});

describe('switching keeps your page (decision 1)', () => {
  it('lands on the same page at the other practice', async () => {
    localStorage.setItem('therapysts:my-practices:v1', JSON.stringify(three));
    get.mockResolvedValue(three);
    switchPractice.mockResolvedValue({ id: '20', role: 'THERAPIST' });
    renderWithApp(<PracticeSwitcher />);
    fireEvent.click(screen.getByRole('button', { name: /Switch practice/ }));
    fireEvent.click(screen.getByRole('menuitemradio', { name: /Calm Clinic/ }));
    await waitFor(() => expect(assign).toHaveBeenCalledWith('/dashboard/schedule?view=week'));
  });

  it('opens a list for a record page, and the nearest page the role there allows', () => {
    const therapist = { role: 'THERAPIST' };
    expect(samePageAt('/dashboard/sessions/900', '?tab=notes', therapist)).toBe('/dashboard/sessions');
    expect(samePageAt('/dashboard/clients/40/', '', therapist)).toBe('/dashboard/clients');
    expect(samePageAt('/dashboard/settings/forms/7', '', { role: 'OWNER' })).toBe('/dashboard/settings/forms');
    expect(samePageAt('/dashboard/settings/payouts', '', therapist)).toBe('/dashboard/settings');
    expect(samePageAt('/dashboard/settings/availability', '', therapist)).toBe('/dashboard/settings/availability');
    expect(samePageAt('/dashboard/sessions', '?scope=all&practice=20', therapist)).toBe('/dashboard/sessions?scope=all');
    expect(samePageAt('/dashboard/notifications', '', therapist)).toBe('/dashboard/notifications');
  });
});

describe('All practices in the switcher (phase 4)', () => {
  it('is on by default for someone in several practices, and is left by choosing a practice', async () => {
    localStorage.setItem('therapysts:my-practices:v1', JSON.stringify(three));
    get.mockResolvedValue(three);
    renderWithApp(<PracticeSwitcher />, { route: '/dashboard/clients' });
    const trigger = await screen.findByRole('button', { name: /Practice: All practices/ });
    fireEvent.click(trigger);
    const menu = screen.getByRole('menu', { name: 'Your practices' });
    expect(within(menu).getByRole('menuitemradio', { name: /All practices/ }).getAttribute('aria-checked')).toBe('true');
    fireEvent.click(within(menu).getByRole('menuitemradio', { name: /Ada Practice/ }));
    await waitFor(() => expect(screen.getByRole('button', { name: /Practice: Ada Practice/ })).toBeTruthy());
    expect(localStorage.getItem('therapysts:all-practices')).toBe('0');
    expect(switchPractice).not.toHaveBeenCalled();
  });

  it('choosing All practices from a one-practice page opens Today', async () => {
    localStorage.setItem('therapysts:my-practices:v1', JSON.stringify(three));
    localStorage.setItem('therapysts:all-practices', '0');
    get.mockResolvedValue(three);
    vi.stubGlobal('location', { ...window.location, assign, replace: assign, pathname: '/dashboard/clients', search: '' });
    renderWithApp(<PracticeSwitcher />, { route: '/dashboard/clients' });
    fireEvent.click(await screen.findByRole('button', { name: /Practice: Ada Practice/ }));
    fireEvent.click(screen.getByRole('menuitemradio', { name: /All practices/ }));
    expect(localStorage.getItem('therapysts:all-practices')).toBe('1');
    expect(await screen.findByRole('button', { name: /Practice: All practices/ })).toBeTruthy();
  });

  it('shows only the pages that add up across practices in the menu, settings included', () => {
    const items = practiceSections({ role: 'OWNER' }, null, true).flatMap((s) => s.groups.flatMap((g) => g.items.map((i) => i.label)));
    expect(items).toEqual(['Today', 'Schedule', 'Sessions', 'Notifications', 'My profile', 'Account & preferences', 'Availability']);
  });
});

describe('Sessions, all practices (decision 3)', () => {
  const rows = [
    { id: '1', startsAt: '2026-12-07T09:00:00Z', endsAt: '2026-12-07T09:50:00Z', status: 'CONFIRMED', paymentMethod: 'PAYSTACK', amountKobo: null, holdExpiresAt: null, bookedBy: null, client: { id: '4', name: 'Bola A.' }, serviceTitle: 'Therapy', provider: { id: '10', name: 'Ada Obi' }, channel: 'VIDEO', practice: { profileId: '10', name: 'Ada Practice' } },
    { id: '2', startsAt: '2026-12-07T11:00:00Z', endsAt: '2026-12-07T11:50:00Z', status: 'CONFIRMED', paymentMethod: 'PAYSTACK', amountKobo: null, holdExpiresAt: null, bookedBy: null, client: { id: '5', name: 'Chi O.' }, serviceTitle: 'Therapy', provider: { id: '20', name: 'Ada Obi' }, channel: 'VIDEO', practice: { profileId: '20', name: 'Calm Clinic' } },
  ];

  it('is the same register, with my sessions everywhere and their practice; another practice’s session opens there', async () => {
    localStorage.setItem('therapysts:my-practices:v1', JSON.stringify(three));
    get.mockImplementation(async (url: string) => (url === '/v1/auth/practices' ? three : url.startsWith('/v1/consult/me/sessions') ? rows : []));
    renderWithApp(<SessionsPage can={{ viewAll: true }} />, { route: '/dashboard/sessions' });
    expect(await screen.findAllByText('Calm Clinic')).toBeTruthy();
    // An owner is told plainly that this is their own work, not the whole practice.
    expect(screen.getByText(/To see a whole practice’s sessions, choose that practice/)).toBeTruthy();
    expect(get).toHaveBeenCalledWith('/v1/consult/me/sessions?status=upcoming');
    const links = screen.getAllByRole('link').map((l) => l.getAttribute('href'));
    expect(links).toContain('/dashboard/sessions/1');
    expect(links).toContain('/dashboard/sessions/2?practice=20');
  });

  it('offers no choice to someone in one practice', async () => {
    get.mockImplementation(async (url: string) => (url === '/v1/auth/practices' ? [three[0]] : []));
    renderWithApp(<SessionsPage can={{ viewAll: true }} />, { route: '/dashboard/sessions?scope=all' });
    await waitFor(() => expect(get).toHaveBeenCalledWith('/v1/consult/practice/sessions?status=upcoming'));
    expect(screen.queryByRole('button', { name: 'All practices' })).toBeNull();
  });
});

describe('opening a page at another practice (decision 5)', () => {
  it('switches first, then reloads the page without the marker', async () => {
    get.mockResolvedValue([]);
    switchPractice.mockResolvedValue({ id: '20' });
    vi.stubGlobal('location', { ...window.location, assign, replace: assign, href: 'http://localhost/dashboard/sessions/2?practice=20' });
    renderWithApp(<PracticeShell><p>Session page</p></PracticeShell>, { route: '/dashboard/sessions/2?practice=20' });
    await waitFor(() => expect(switchPractice).toHaveBeenCalledWith('20'));
    await waitFor(() => expect(assign).toHaveBeenCalledWith('/dashboard/sessions/2'));
    expect(screen.queryByText('Session page')).toBeNull();
  });
});

describe('the Settings menu in the sidebar', () => {
  // docs/issues: "The settings menu open by default after login or page refresh."
  // It used to remember being opened in this browser; now the page decides.
  const settingsToggle = async () =>
    (await screen.findAllByRole('button')).find((b) => b.textContent?.trim() === 'Settings' && b.hasAttribute('aria-expanded'))!;

  it('starts closed on Today, after a sign-in or a refresh, even if it was opened before', async () => {
    localStorage.setItem('therapysts:all-practices', '0');
    localStorage.setItem('unclutter_sidebar_settings_open', '1'); // the old remembered state
    get.mockResolvedValue([]);
    renderWithApp(<PracticeShell><p>Today</p></PracticeShell>, { route: '/dashboard' });
    expect((await settingsToggle()).getAttribute('aria-expanded')).toBe('false');
  });

  it('starts open on one of its own pages', async () => {
    localStorage.setItem('therapysts:all-practices', '0');
    get.mockResolvedValue([]);
    renderWithApp(<PracticeShell><p>Account</p></PracticeShell>, { route: '/dashboard/settings/account' });
    expect((await settingsToggle()).getAttribute('aria-expanded')).toBe('true');
  });
});
