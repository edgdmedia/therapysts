import { afterEach, describe, expect, it, vi } from 'vitest';
import React from 'react';
import { cleanup, fireEvent, renderWithApp, screen, waitFor } from '../../../../test/renderWithApp';

/* Feedback #6: a client deletes their own account. Only the network is stubbed. */
const post = vi.fn();
vi.mock('../../../../utils/apiClient', async (importOriginal) => {
  const real = await importOriginal<typeof import('../../../../utils/apiClient')>();
  return { ...real, api: { ...real.api, post: (...a: unknown[]) => post(...a) } };
});
const logout = vi.fn().mockResolvedValue(undefined);
vi.mock('../../../../context/AuthContext', async (importOriginal) => {
  const real = await importOriginal<typeof import('../../../../context/AuthContext')>();
  return { ...real, useAuth: () => ({ logout }) };
});
const { DeleteAccountCard } = await import('../DeleteAccountCard');

afterEach(() => {
  cleanup();
  post.mockReset();
  logout.mockClear();
});

describe('deleting my account', () => {
  it('says what goes and what stays, asks for the password, then signs out', async () => {
    const assign = vi.fn();
    Object.defineProperty(window, 'location', { value: { ...window.location, assign }, configurable: true });
    post.mockResolvedValue({ practices: 1 });
    renderWithApp(<DeleteAccountCard />);

    fireEvent.click(screen.getByRole('button', { name: 'Delete my account…' }));
    expect(screen.getByText(/What stays:/)).toBeTruthy();
    const go = screen.getByRole('button', { name: 'Delete my account for good' }) as HTMLButtonElement;
    expect(go.disabled).toBe(true);

    fireEvent.change(screen.getByLabelText('Your password'), { target: { value: 'secret-pass' } });
    fireEvent.click(go);
    await waitFor(() => expect(post).toHaveBeenCalledWith('/v1/privacy/me/delete-account', { password: 'secret-pass' }));
    await waitFor(() => expect(assign).toHaveBeenCalledWith('/'));
    expect(logout).toHaveBeenCalled();
  });

  it('submits the form when the button is clicked, not only on Enter', () => {
    // The UI Button hardcodes type="button", so a <Button type="submit"> never
    // submitted: the card looked right and did nothing. This is the guard.
    renderWithApp(<DeleteAccountCard />);
    fireEvent.click(screen.getByRole('button', { name: 'Delete my account…' }));
    const go = screen.getByRole('button', { name: 'Delete my account for good' });
    expect(go.getAttribute('type')).toBe('submit');
    expect(go.closest('form')).not.toBeNull();
  });

  it("shows why it can't, and keeps them signed in", async () => {
    post.mockRejectedValue(new Error('You have a session still booked. Cancel it, or ask your practice to, then delete your account.'));
    renderWithApp(<DeleteAccountCard />);
    fireEvent.click(screen.getByRole('button', { name: 'Delete my account…' }));
    fireEvent.change(screen.getByLabelText('Your password'), { target: { value: 'secret-pass' } });
    fireEvent.click(screen.getByRole('button', { name: 'Delete my account for good' }));
    expect((await screen.findByRole('alert')).textContent).toMatch(/session still booked/);
    expect(logout).not.toHaveBeenCalled();
  });
});
