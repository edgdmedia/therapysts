import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import React from 'react';
import { Route, Routes } from 'react-router-dom';
import { cleanup, fireEvent, renderWithApp, screen, waitFor } from '../../../test/renderWithApp';

const post = vi.fn();
vi.mock('../../../utils/apiClient', async (importOriginal) => {
const real = await importOriginal<typeof import('../../../utils/apiClient')>();
return { ...real, api: { ...real.api, post: (...a: unknown[]) => post(...a) } };
});

const { VerifyEmailPage } = await import('../VerifyEmailPage');

function renderPage(route = '/verify-email?email=ada@example.com') {
return renderWithApp(
<Routes>
<Route path="/verify-email" element={<VerifyEmailPage />} />
<Route path="/login" element={<div>sign in page</div>} />
</Routes>,
{ route },
);
}

function submitForm() {
fireEvent.submit(screen.getByRole('button', { name: /Verify email/ }).closest('form')!);
}

beforeEach(() => post.mockReset().mockResolvedValue({}));
afterEach(cleanup);

describe('verify email page', () => {
it('shows the code form with the email from the link filled in', async () => {
renderPage();
expect(await screen.findByText('Verify your email')).toBeTruthy();
expect(screen.getByText(/We sent a 6-digit code to your inbox/)).toBeTruthy();
expect((screen.getByLabelText('Email') as HTMLInputElement).value).toBe('ada@example.com');
expect(screen.getByLabelText('6-digit code')).toBeTruthy();
expect(screen.getByRole('button', { name: /Verify email/ })).toBeTruthy();
});

it('verifies the typed code against the lowercased email and shows the confirmed screen', async () => {
renderPage('/verify-email');
await screen.findByText('Verify your email');
fireEvent.change(screen.getByLabelText('Email'), { target: { value: ' ADA@Example.com ' } });
fireEvent.change(screen.getByLabelText('6-digit code'), { target: { value: '123456' } });
fireEvent.click(screen.getByRole('button', { name: /Verify email/ }));
expect(await screen.findByText('Email verified')).toBeTruthy();
expect(screen.getByText(/Your email has been confirmed/)).toBeTruthy();
await waitFor(() => expect(post).toHaveBeenCalledWith('/v1/auth/verify-email', { email: 'ada@example.com', code: '123456' }));
fireEvent.click(screen.getByRole('button', { name: /Continue to sign in/ }));
expect(await screen.findByText('sign in page')).toBeTruthy();
});

it('asks for the email address when none is given', async () => {
renderPage('/verify-email');
await screen.findByText('Verify your email');
fireEvent.change(screen.getByLabelText('6-digit code'), { target: { value: '123456' } });
submitForm();
expect(await screen.findByText('Enter the email address you registered with.')).toBeTruthy();
expect(post).not.toHaveBeenCalled();
});

it('asks for the full 6-digit code when only part of it is typed', async () => {
renderPage();
await screen.findByText('Verify your email');
fireEvent.change(screen.getByLabelText('6-digit code'), { target: { value: '123' } });
submitForm();
expect(await screen.findByText('Enter the 6-digit code from your email.')).toBeTruthy();
expect(post).not.toHaveBeenCalled();
});

it('shows the reason when the code is wrong or expired', async () => {
post.mockRejectedValue(new Error('That code is incorrect or has expired.'));
renderPage();
await screen.findByText('Verify your email');
fireEvent.change(screen.getByLabelText('6-digit code'), { target: { value: '000000' } });
fireEvent.click(screen.getByRole('button', { name: /Verify email/ }));
expect(await screen.findByText('That code is incorrect or has expired.')).toBeTruthy();
expect(screen.getByText('Verify your email')).toBeTruthy();
});

it('resends a code to the typed email and starts the wait before the next resend', async () => {
post.mockResolvedValue({ message: 'A new code is on its way.' });
renderPage();
await screen.findByText('Verify your email');
fireEvent.click(screen.getByRole('button', { name: /Resend the code/ }));
expect(await screen.findByText('A new code is on its way.')).toBeTruthy();
await waitFor(() => expect(post).toHaveBeenCalledWith('/v1/auth/resend-verification', { email: 'ada@example.com' }));
const resend = screen.getByRole('button', { name: /Resend code in 30s/ }) as HTMLButtonElement;
expect(resend.disabled).toBe(true);
});

it('asks for the email address before resending', async () => {
renderPage('/verify-email');
await screen.findByText('Verify your email');
fireEvent.click(screen.getByRole('button', { name: /Resend the code/ }));
expect(await screen.findByText('Enter the email address you registered with first.')).toBeTruthy();
expect(post).not.toHaveBeenCalled();
});

it('shows the reason when resending fails', async () => {
post.mockRejectedValue(new Error('We could not send a new code. Please try again later.'));
renderPage();
await screen.findByText('Verify your email');
fireEvent.click(screen.getByRole('button', { name: /Resend the code/ }));
expect(await screen.findByText('We could not send a new code. Please try again later.')).toBeTruthy();
});

it('links to sign in for people who already verified', async () => {
renderPage();
await screen.findByText('Verify your email');
const link = screen.getByRole('link', { name: 'Sign in' });
expect(link.getAttribute('href')).toBe('/login');
});
});
