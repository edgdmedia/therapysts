import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import React from 'react';
import { Route, Routes } from 'react-router-dom';
import { cleanup, fireEvent, renderWithApp, screen, waitFor } from '../../../test/renderWithApp';

const post = vi.fn();
vi.mock('../../../utils/apiClient', async (importOriginal) => {
const real = await importOriginal<typeof import('../../../utils/apiClient')>();
return { ...real, api: { ...real.api, post: (...a: unknown[]) => post(...a) } };
});

const { ResetPasswordPage } = await import('../ResetPasswordPage');

const STRONG = 'Str0ng!pass';

function renderPage(route = '/auth/reset-password/reset-token-123') {
return renderWithApp(
<Routes>
<Route path="/auth/reset-password/:token" element={<ResetPasswordPage />} />
<Route path="/auth/reset-password" element={<ResetPasswordPage />} />
<Route path="/auth/login" element={<div>log in page</div>} />
</Routes>,
{ route },
);
}

function fill(password: string, confirm = password) {
fireEvent.change(screen.getByLabelText('New password'), { target: { value: password } });
fireEvent.change(screen.getByLabelText('Confirm new password'), { target: { value: confirm } });
}

beforeEach(() => post.mockReset().mockResolvedValue({}));
afterEach(cleanup);

describe('reset password page', () => {
it('shows the set new password form', async () => {
renderPage();
expect(await screen.findByText('Set new password')).toBeTruthy();
expect(screen.getByText(/Create a strong password for your practice account/)).toBeTruthy();
expect(screen.getByLabelText('New password')).toBeTruthy();
expect(screen.getByLabelText('Confirm new password')).toBeTruthy();
expect(screen.getByRole('button', { name: 'Update password' })).toBeTruthy();
expect(screen.getByRole('link', { name: /Back to log in/ }).getAttribute('href')).toBe('/auth/login');
});

it('rates a short password weak and a long one strong while typing', async () => {
renderPage();
await screen.findByText('Set new password');
fireEvent.change(screen.getByLabelText('New password'), { target: { value: 'abc' } });
expect(screen.getByText('Weak')).toBeTruthy();
fireEvent.change(screen.getByLabelText('New password'), { target: { value: 'correct horse battery staple' } });
expect(screen.getByText('Strong')).toBeTruthy();
});

it('refuses mismatched passwords before calling the API', async () => {
renderPage();
await screen.findByText('Set new password');
fill(STRONG, 'Str0ng!passX');
fireEvent.click(screen.getByRole('button', { name: 'Update password' }));
expect(await screen.findByText('Passwords do not match.')).toBeTruthy();
expect(post).not.toHaveBeenCalled();
});

it('names the password rules that are missing', async () => {
renderPage();
await screen.findByText('Set new password');
fill('password1');
fireEvent.click(screen.getByRole('button', { name: 'Update password' }));
expect(await screen.findByText(/Password must include: Uppercase & lowercase letters, A special character/)).toBeTruthy();
expect(post).not.toHaveBeenCalled();
});

it('explains a reset link with no token instead of calling the API', async () => {
renderPage('/auth/reset-password');
await screen.findByText('Set new password');
fill(STRONG);
fireEvent.click(screen.getByRole('button', { name: 'Update password' }));
expect(await screen.findByText('This reset link is missing its token. Please request a new link.')).toBeTruthy();
expect(post).not.toHaveBeenCalled();
});

it('shows the reason when the reset link is expired or already used', async () => {
post.mockRejectedValue(new Error('That reset link has expired. Please request a new one.'));
renderPage();
await screen.findByText('Set new password');
fill(STRONG);
fireEvent.click(screen.getByRole('button', { name: 'Update password' }));
expect(await screen.findByText(/has expired/)).toBeTruthy();
await waitFor(() => expect(post).toHaveBeenCalledWith('/v1/auth/reset-password', { token: 'reset-token-123', newPassword: STRONG }));
});

it('updates the password with the link token, confirms, and goes to log in', async () => {
renderPage();
await screen.findByText('Set new password');
fill(STRONG);
fireEvent.click(screen.getByRole('button', { name: 'Update password' }));
expect(await screen.findByText('Password updated')).toBeTruthy();
expect(screen.getByText('Redirecting you to log in…')).toBeTruthy();
await waitFor(() => expect(post).toHaveBeenCalledWith('/v1/auth/reset-password', { token: 'reset-token-123', newPassword: STRONG }));
expect(await screen.findByText('log in page', {}, { timeout: 4000 })).toBeTruthy();
});
});
