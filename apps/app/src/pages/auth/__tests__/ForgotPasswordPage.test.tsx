import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import React from 'react';
import { Route, Routes } from 'react-router-dom';
import { cleanup, fireEvent, renderWithApp, screen, waitFor } from '../../../test/renderWithApp';

const post = vi.fn();
vi.mock('../../../utils/apiClient', async (importOriginal) => {
const real = await importOriginal<typeof import('../../../utils/apiClient')>();
return { ...real, api: { ...real.api, post: (...a: unknown[]) => post(...a) } };
});

const { ForgotPasswordPage } = await import('../ForgotPasswordPage');

function renderPage() {
return renderWithApp(
<Routes>
<Route path="/auth/forgot-password" element={<ForgotPasswordPage />} />
<Route path="/auth/login" element={<div>log in page</div>} />
</Routes>,
{ route: '/auth/forgot-password' },
);
}

beforeEach(() => post.mockReset().mockResolvedValue({}));
afterEach(cleanup);

describe('forgot password page', () => {
it('asks for the email address and offers a way back to log in', async () => {
renderPage();
expect(await screen.findByText('Reset your password')).toBeTruthy();
expect(screen.getByText(/we'll send you a password reset link/i)).toBeTruthy();
expect(screen.getByLabelText('Email address')).toBeTruthy();
expect(screen.getByRole('button', { name: 'Send reset link' })).toBeTruthy();
const back = screen.getByRole('link', { name: /Back to log in/ });
expect(back.getAttribute('href')).toBe('/auth/login');
fireEvent.click(back);
expect(await screen.findByText('log in page')).toBeTruthy();
});

it('sends the reset request for the typed email and confirms the reset email was sent', async () => {
post.mockResolvedValue({ message: 'If that email has an account, a reset link is on its way.' });
renderPage();
await screen.findByText('Reset your password');
fireEvent.change(screen.getByLabelText('Email address'), { target: { value: 'ada@example.com' } });
fireEvent.click(screen.getByRole('button', { name: 'Send reset link' }));
expect(await screen.findByText('Reset email sent')).toBeTruthy();
expect(screen.getByText('If that email has an account, a reset link is on its way.')).toBeTruthy();
await waitFor(() => expect(post).toHaveBeenCalledWith('/v1/auth/forgot-password', { email: 'ada@example.com' }));
});

it('falls back to the one-hour wording when the reply carries no message', async () => {
post.mockResolvedValue({});
renderPage();
await screen.findByText('Reset your password');
fireEvent.change(screen.getByLabelText('Email address'), { target: { value: 'ada@example.com' } });
fireEvent.click(screen.getByRole('button', { name: 'Send reset link' }));
expect(await screen.findByText('Check your inbox for instructions. The link is good for one hour.')).toBeTruthy();
});

it('shows the reason when sending fails and keeps the form', async () => {
post.mockRejectedValue(new Error('We could not send that email. Please try again.'));
renderPage();
await screen.findByText('Reset your password');
fireEvent.change(screen.getByLabelText('Email address'), { target: { value: 'ada@example.com' } });
fireEvent.click(screen.getByRole('button', { name: 'Send reset link' }));
expect(await screen.findByText('We could not send that email. Please try again.')).toBeTruthy();
expect(screen.getByLabelText('Email address')).toBeTruthy();
});

it('lets the person send it again from the confirmation', async () => {
renderPage();
await screen.findByText('Reset your password');
fireEvent.change(screen.getByLabelText('Email address'), { target: { value: 'ada@example.com' } });
fireEvent.click(screen.getByRole('button', { name: 'Send reset link' }));
expect(await screen.findByText('Reset email sent')).toBeTruthy();
fireEvent.click(screen.getByRole('button', { name: 'Send it again' }));
expect(await screen.findByText('Reset your password')).toBeTruthy();
fireEvent.click(screen.getByRole('button', { name: 'Send reset link' }));
await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
expect(await screen.findByText('Reset email sent')).toBeTruthy();
});
});
