import { afterEach, describe, expect, it, vi } from 'vitest';
import React from 'react';
import { cleanup, fireEvent, renderWithApp, screen, waitFor } from '../../../../test/renderWithApp';

/* A client seen by two practices: every session in one list, one tap into the other portal. Only the network is stubbed. */
const get = vi.fn();
const post = vi.fn();
vi.mock('../../../../utils/apiClient', async (importOriginal) => {
  const real = await importOriginal<typeof import('../../../../utils/apiClient')>();
  return { ...real, api: { ...real.api, get: (...a: unknown[]) => get(...a), post: (...a: unknown[]) => post(...a) }, getBookingUrl: (slug: string) => `https://${slug}.example.test` };
});
const { AllPracticesCard } = await import('../AllPracticesCard');

const practice = (profileId: string, name: string, current: boolean, upcoming: unknown[] = []) => ({ profileId, name, slug: name.toLowerCase(), logoUrl: null, current, upcoming });
const session = (id: string, startsAt: string) => ({ id, serviceTitle: `Session ${id}`, therapistName: 'Dr Bello', startsAt, endsAt: startsAt, status: 'CONFIRMED' });

afterEach(() => {
  cleanup();
  localStorage.clear();
});

describe('all your sessions', () => {
  it('is not shown to a client of one practice', async () => {
    get.mockResolvedValue([practice('1', 'Calm', true)]);
    renderWithApp(<AllPracticesCard />);
    await waitFor(() => expect(get).toHaveBeenCalledWith('/v1/consult/portal/all'));
    expect(screen.queryByText('ALL YOUR SESSIONS')).toBeNull();
  });

  it('lists sessions from every practice, soonest first, and opens the other portal', async () => {
    get.mockResolvedValue([
      practice('1', 'Calm', true, [session('a', '2026-12-12T09:00:00.000Z')]),
      practice('2', 'Hope', false, [session('b', '2026-12-10T09:00:00.000Z')]),
    ]);
    post.mockResolvedValue({});
    const assign = vi.fn();
    Object.defineProperty(window, 'location', { value: { ...window.location, assign }, configurable: true });
    renderWithApp(<AllPracticesCard />);

    const titles = (await screen.findAllByText(/^Session /)).map((el) => el.textContent);
    expect(titles).toEqual(['Session b', 'Session a']);
    expect(localStorage.getItem('therapysts:many-practices')).toBe('1');

    fireEvent.click(screen.getByRole('button', { name: 'Open your portal at Hope' }));
    await waitFor(() => expect(post).toHaveBeenCalledWith('/v1/auth/switch/client', { profileId: '2' }));
    await waitFor(() => expect(assign).toHaveBeenCalledWith('https://hope.example.test/portal'));
    expect(screen.queryByRole('button', { name: /Open your portal at Calm/ })).toBeNull();
  });
});
