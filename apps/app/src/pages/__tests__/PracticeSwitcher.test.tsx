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
  return { ...real, useAuth: () => ({ profile: { id: '10', role: 'OWNER', practiceName: 'Ada Practice' }, switchPractice }) };
});
const { PracticeSwitcher } = await import('../../components/shell/PracticeSwitcher');
const { MyWeekPage } = await import('../practice/MyWeekPage');

const three = [
  { profileId: '10', name: 'Ada Practice', slug: 'ada', logoUrl: null, role: 'OWNER', current: true },
  { profileId: '20', name: 'Calm Clinic', slug: 'calm', logoUrl: null, role: 'THERAPIST', current: false },
  { profileId: '30', name: 'Hope Centre', slug: 'hope', logoUrl: null, role: 'THERAPIST', current: false },
];
const assign = vi.fn();

beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal('location', { ...window.location, assign });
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
    get.mockResolvedValue(three);
    switchPractice.mockResolvedValue({});
    renderWithApp(<PracticeSwitcher />);
    const trigger = await screen.findByRole('button', { name: /Practice: Ada Practice/ });
    expect(screen.getByText('Owner')).toBeTruthy();
    fireEvent.click(trigger);
    const menu = screen.getByRole('menu', { name: 'Your practices' });
    expect(within(menu).getAllByRole('menuitemradio').map((b) => b.getAttribute('aria-checked'))).toEqual(['true', 'false', 'false']);
    fireEvent.click(within(menu).getByRole('menuitemradio', { name: /Calm Clinic/ }));
    await waitFor(() => expect(switchPractice).toHaveBeenCalledWith('20'));
    expect(assign).toHaveBeenCalledWith('/dashboard');
  });

  it('remembers the list in this browser, so it opens at once next time', async () => {
    get.mockResolvedValue(three);
    renderWithApp(<PracticeSwitcher />);
    await screen.findByRole('button', { name: /Practice: Ada Practice/ });
    cleanup();
    get.mockReturnValue(new Promise(() => undefined)); // the API is slow this time
    renderWithApp(<PracticeSwitcher />);
    expect(screen.getByRole('button', { name: /Practice: Ada Practice/ })).toBeTruthy();
  });

  it('is just the practice name for someone in one practice', async () => {
    get.mockResolvedValue([three[0]]);
    renderWithApp(<PracticeSwitcher />);
    await waitFor(() => expect(get).toHaveBeenCalled());
    expect(screen.getByText('Ada Practice')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Switch practice/ })).toBeNull();
  });
});

describe('My week across practices', () => {
  it('lists sessions from every practice, opens another practice’s session by switching, and flags overlapping hours', async () => {
    get.mockImplementation(async (url: string) => {
      if (url.startsWith('/v1/consult/me/across-practices')) {
        const today = new Date();
        const at = (h: number) => new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate(), h)).toISOString();
        return [
          { bookingId: '1', profileId: '10', practiceName: 'Ada Practice', serviceTitle: 'Therapy', clientName: 'Bola A.', startsAt: at(9), endsAt: at(10), status: 'CONFIRMED', format: 'ONLINE' },
          { bookingId: '2', profileId: '20', practiceName: 'Calm Clinic', serviceTitle: 'Therapy', clientName: 'Chi O.', startsAt: at(11), endsAt: at(12), status: 'CONFIRMED', format: 'IN_PERSON' },
        ];
      }
      if (url === '/v1/consult/me/hours-across-practices') {
        return [
          { profileId: '10', practiceName: 'Ada Practice', sessionLengthMinutes: 50, times: [{ weekday: 0, start: '09:00', overlapsWith: 'Calm Clinic' }] },
          { profileId: '20', practiceName: 'Calm Clinic', sessionLengthMinutes: 60, times: [{ weekday: 0, start: '09:30', overlapsWith: 'Ada Practice' }] },
        ];
      }
      return [];
    });
    switchPractice.mockResolvedValue({});
    renderWithApp(<MyWeekPage />);
    expect(await screen.findByText('Bola A.')).toBeTruthy();
    const own = screen.getAllByRole('link').find((l) => l.textContent?.startsWith('Open: Bola A.'));
    expect(own?.getAttribute('href')).toBe('/dashboard/sessions/1');
    const other = screen.getAllByRole('button').find((b) => b.textContent?.startsWith('Open in Calm Clinic: Chi O.'));
    fireEvent.click(other!);
    await waitFor(() => expect(switchPractice).toHaveBeenCalledWith('20'));
    expect(assign).toHaveBeenCalledWith('/dashboard/sessions/2');
    expect(await screen.findByRole('heading', { name: 'My working hours' })).toBeTruthy();
    expect(screen.getByText(/1 time overlaps your hours at Calm Clinic/)).toBeTruthy();
  });
});
