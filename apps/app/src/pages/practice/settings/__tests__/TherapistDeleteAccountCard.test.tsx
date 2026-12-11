import { afterEach, describe, expect, it, vi } from 'vitest';
import React from 'react';
import { cleanup, fireEvent, renderWithApp, screen, waitFor } from '../../../../test/renderWithApp';

/* A therapist deletes their own account; the practice they own closes with it. Only the network is stubbed. */
const post = vi.fn();
vi.mock('../../../../utils/apiClient', async (importOriginal) => {
  const real = await importOriginal<typeof import('../../../../utils/apiClient')>();
  return { ...real, api: { ...real.api, post: (...a: unknown[]) => post(...a) } };
});
const logout = vi.fn().mockResolvedValue(undefined);
let profile: Record<string, unknown> | null = null;
vi.mock('../../../../context/AuthContext', async (importOriginal) => {
  const real = await importOriginal<typeof import('../../../../context/AuthContext')>();
  return { ...real, useAuth: () => ({ profile, logout }) };
});
const { TherapistDeleteAccountCard } = await import('../TherapistDeleteAccountCard');

afterEach(() => {
  cleanup();
  post.mockReset();
  logout.mockClear();
});

function open() {
  const assign = vi.fn();
  Object.defineProperty(window, 'location', { value: { ...window.location, assign }, configurable: true });
  renderWithApp(<TherapistDeleteAccountCard />);
  fireEvent.click(screen.getByRole('button', { name: 'Delete my account…' }));
  fireEvent.change(screen.getByLabelText('Your password'), { target: { value: 'secret-pass' } });
  return { assign, go: screen.getByRole('button', { name: 'Delete my account for good' }) as HTMLButtonElement };
}

describe('a therapist deleting their account', () => {
  it('for a profile only: asks for the password, then signs out', async () => {
    profile = { role: 'OWNER', onboardingIntent: 'PROFILE', tenantSlug: 'ada-obi' };
    post.mockResolvedValue({ closed: 1 });
    const { assign, go } = open();
    expect(screen.queryByText(/Your practice closes/)).toBeNull();
    fireEvent.click(go);
    await waitFor(() => expect(post).toHaveBeenCalledWith('/v1/privacy/me/delete-therapist-account', { password: 'secret-pass', confirmSlugs: [] }));
    await waitFor(() => expect(assign).toHaveBeenCalledWith('/'));
    expect(logout).toHaveBeenCalled();
  });

  it('for a practice with Desk: says it closes, and waits for its address to be typed', async () => {
    profile = { role: 'OWNER', onboardingIntent: 'PRACTICE', tenantSlug: 'calm-clinic', practiceName: 'Calm Clinic' };
    post.mockResolvedValue({ closed: 1 });
    const { go } = open();
    expect(screen.getByText(/Your practice closes:/)).toBeTruthy();
    expect(go.disabled).toBe(true);
    fireEvent.change(screen.getByLabelText(/Type your practice address, calm-clinic/), { target: { value: 'calm-clinic' } });
    expect(go.disabled).toBe(false);
    fireEvent.click(go);
    await waitFor(() => expect(post).toHaveBeenCalledWith('/v1/privacy/me/delete-therapist-account', { password: 'secret-pass', confirmSlugs: ['calm-clinic'] }));
  });

  it('shows why it failed and keeps them signed in', async () => {
    profile = { role: 'OWNER', onboardingIntent: 'PROFILE', tenantSlug: 'ada-obi' };
    post.mockRejectedValue(new Error('That password is not right.'));
    const { go } = open();
    fireEvent.click(go);
    expect((await screen.findByRole('alert')).textContent).toMatch(/password is not right/);
    expect(logout).not.toHaveBeenCalled();
  });

  it('submits the form when the button is clicked, not only on Enter', () => {
    // The UI Button hardcodes type="button", so a <Button type="submit"> never
    // submitted: the card looked right and did nothing. This is the guard.
    profile = { role: 'OWNER', onboardingIntent: 'PROFILE', tenantSlug: 'ada-obi' };
    post.mockResolvedValue({ closed: 1 });
    const { go } = open();
    expect(go.getAttribute('type')).toBe('submit');
    expect(go.closest('form')).not.toBeNull();
  });

  it('is not shown to staff who do not own the practice', () => {
    profile = { role: 'THERAPIST', onboardingIntent: 'PRACTICE', tenantSlug: 'calm-clinic' };
    renderWithApp(<TherapistDeleteAccountCard />);
    expect(screen.queryByRole('button', { name: 'Delete my account…' })).toBeNull();
  });
});
