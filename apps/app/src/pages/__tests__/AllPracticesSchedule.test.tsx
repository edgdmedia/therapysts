import { afterEach, describe, expect, it, vi } from 'vitest';
import React from 'react';
import { cleanup, fireEvent, renderWithApp, screen } from '../../test/renderWithApp';

/** Schedule, All practices (phase 4): my own sessions everywhere; opening one goes to its practice. */
const get = vi.fn();
vi.mock('../../utils/apiClient', async (importOriginal) => {
  const real = await importOriginal<typeof import('../../utils/apiClient')>();
  return { ...real, api: { ...real.api, get: (...a: unknown[]) => get(...a) } };
});
const { AllPracticesSchedule } = await import('../practice/AllPracticesSchedule');

afterEach(() => {
  cleanup();
  get.mockReset();
  localStorage.clear();
});

describe('Schedule, all practices', () => {
  it('shows my sessions with their practice, opens one there, and asks which practice before booking', async () => {
    const at = new Date();
    at.setHours(10, 0, 0, 0);
    localStorage.setItem(
      'therapysts:my-practices:v1',
      JSON.stringify([
        { profileId: '10', name: 'Ada Practice', slug: 'ada', logoUrl: null, role: 'OWNER', current: true },
        { profileId: '20', name: 'Calm Clinic', slug: 'calm', logoUrl: null, role: 'THERAPIST', current: false },
      ]),
    );
    get.mockImplementation(async (url: string) =>
      url.startsWith('/v1/consult/me/sessions')
        ? [
            {
              id: '2', startsAt: at.toISOString(), endsAt: new Date(at.getTime() + 50 * 60_000).toISOString(), status: 'CONFIRMED',
              paymentMethod: 'PAYSTACK', holdExpiresAt: null, bookedBy: null, client: { id: '5', name: 'Chi O.' }, serviceTitle: 'Therapy',
              practice: { profileId: '20', name: 'Calm Clinic' },
            },
          ]
        : url === '/v1/auth/practices' ? [] : {},
    );
    renderWithApp(<AllPracticesSchedule />, { route: '/dashboard/schedule' });

    fireEvent.click((await screen.findAllByText('Chi O. · Calm Clinic'))[0]);
    expect(screen.getByRole('button', { name: 'Open at Calm Clinic' })).toBeTruthy();
    expect(screen.queryByText('Cancel Session')).toBeNull();
    expect(screen.queryByText(/Add open time/)).toBeNull();

    fireEvent.click(screen.getAllByRole('button', { name: /New booking|Book/ })[0]);
    expect(screen.getByRole('dialog', { name: 'New booking: which practice?' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Calm Clinic' })).toBeTruthy();
  });
});
