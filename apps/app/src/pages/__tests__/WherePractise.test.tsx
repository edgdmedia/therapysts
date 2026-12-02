import { afterEach, describe, expect, it, vi } from 'vitest';
import React from 'react';
import { cleanup, fireEvent, renderWithApp, screen, waitFor } from '../../test/renderWithApp';

const get = vi.fn();
const put = vi.fn();
vi.mock('../../utils/apiClient', async (importOriginal) => {
  const real = await importOriginal<typeof import('../../utils/apiClient')>();
  return { ...real, api: { ...real.api, get: (...a: unknown[]) => get(...a), put: (...a: unknown[]) => put(...a) } };
});
const { WherePractise } = await import('../practice/profile/WherePractise');

afterEach(() => {
  cleanup();
  get.mockReset();
  put.mockReset();
});

const two = [
  { id: '10', name: 'Ada Practice', showOnProfile: true },
  { id: '50', name: 'Calm Clinic', showOnProfile: true },
];

describe('Where I practise (clinic teams)', () => {
  it('hides a practice from the public profile', async () => {
    get.mockResolvedValue(two);
    put.mockResolvedValue({ id: '50', showOnProfile: false });
    renderWithApp(<WherePractise />);
    const calm = await screen.findByRole('switch', { name: 'Show Calm Clinic on my profile' });
    fireEvent.click(calm);
    await waitFor(() => expect(put).toHaveBeenCalledWith('/v1/practitioner-profile/me/places/50', { showOnProfile: false }));
    expect(calm.getAttribute('aria-checked')).toBe('false');
  });

  it('puts the switch back when saving fails', async () => {
    get.mockResolvedValue(two);
    put.mockRejectedValue(new Error('down'));
    renderWithApp(<WherePractise />);
    const calm = await screen.findByRole('switch', { name: 'Show Calm Clinic on my profile' });
    fireEvent.click(calm);
    await waitFor(() => expect(calm.getAttribute('aria-checked')).toBe('true'));
  });

  it('is not shown to someone at one practice', async () => {
    get.mockResolvedValue([two[0]]);
    renderWithApp(<WherePractise />);
    await waitFor(() => expect(get).toHaveBeenCalled());
    expect(screen.queryByText('Where I practise')).toBeNull();
  });
});
