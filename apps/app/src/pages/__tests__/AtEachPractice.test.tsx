import { afterEach, describe, expect, it, vi } from 'vitest';
import React from 'react';
import { cleanup, renderWithApp, screen } from '../../test/renderWithApp';

/** My profile, All practices: each practice's own settings, edited at that practice. */
const get = vi.fn();
vi.mock('../../utils/apiClient', async (importOriginal) => {
  const real = await importOriginal<typeof import('../../utils/apiClient')>();
  return { ...real, api: { ...real.api, get: (...a: unknown[]) => get(...a) } };
});
const { AtEachPractice } = await import('../practice/profile/AtEachPractice');

afterEach(cleanup);

describe('My profile, at each practice', () => {
  it('lists every practice with how I see clients there, and a way to edit it there', async () => {
    get.mockResolvedValue({
      practices: [
        { profileId: '2', name: 'Dr. Jane Smith Therapy', offersOnline: true, offersInPerson: true, locations: [{ id: '4', name: 'Lekki' }] },
        { profileId: '9', name: 'Calm Clinic', offersOnline: false, offersInPerson: false, locations: [] },
      ],
      hours: [],
    });
    renderWithApp(<AtEachPractice />);
    expect(await screen.findByText('Online · In person (Lekki)')).toBeTruthy();
    expect(screen.getByText('Not seeing clients yet')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Edit at Calm Clinic' }).getAttribute('href')).toBe('/dashboard/profile?tab=practice&practice=9');
  });
});
