import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import React from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import { cleanup, fireEvent, renderWithApp, screen, waitFor } from '../../../test/renderWithApp';

const post = vi.fn();
vi.mock('../../../utils/apiClient', async (importOriginal) => {
const real = await importOriginal<typeof import('../../../utils/apiClient')>();
return { ...real, api: { ...real.api, post: (...a: unknown[]) => post(...a) } };
});

const { ClientAccountSetupPage } = await import('../ClientAccountSetupPage');

function VerifyLanded() {
const l = useLocation();
const state = l.state as { email?: string } | null;
return <p>verify your email for {state?.email ?? 'nobody'}</p>;
}

function renderPage() {
return renderWithApp(
<Routes>
<Route path="/client-account-lab/setup" element={<ClientAccountSetupPage />} />
<Route path="/verify-email" element={<VerifyLanded />} />
<Route path="/login" element={<div>sign in page</div>} />
</Routes>,
{ route: '/client-account-lab/setup' },
);
}

function fill(name: string, email: string, password: string) {
fireEvent.change(screen.getByLabelText('Full name'), { target: { value: name } });
fireEvent.change(screen.getByLabelText('Email'), { target: { value: email } });
fireEvent.change(screen.getByLabelText('Password'), { target: { value: password } });
}

beforeEach(() => post.mockReset().mockResolvedValue({}));
afterEach(cleanup);

describe('client account setup page', () => {
it('shows the finish setting up form', async () => {
renderPage();
expect(await screen.findByText('Finish setting up your account')).toBeTruthy();
expect(screen.getByText(/Use the same email you booked with/)).toBeTruthy();
expect(screen.getByLabelText('Full name')).toBeTruthy();
expect(screen.getByLabelText('Email')).toBeTruthy();
expect(screen.getByLabelText('Password')).toBeTruthy();
expect(screen.getByRole('button', { name: /Create client account/ })).toBeTruthy();
});

it('creates the client account with the name split into first and last name, then goes to verify email', async () => {
renderPage();
await screen.findByText('Finish setting up your account');
fill('Adaeze Okonkwo Smith', 'ada@example.com', 'correct horse battery');
fireEvent.click(screen.getByRole('button', { name: /Create client account/ }));
await waitFor(() =>
expect(post).toHaveBeenCalledWith('/v1/auth/register', {
email: 'ada@example.com',
password: 'correct horse battery',
firstName: 'Adaeze',
lastName: 'Okonkwo Smith',
type: 'user',
}),
);
expect(await screen.findByText('verify your email for ada@example.com')).toBeTruthy();
});

it('sends an empty last name for a one-word name', async () => {
renderPage();
await screen.findByText('Finish setting up your account');
fill('Adaeze', 'ada@example.com', 'correct horse battery');
fireEvent.click(screen.getByRole('button', { name: /Create client account/ }));
await waitFor(() =>
expect(post).toHaveBeenCalledWith('/v1/auth/register', expect.objectContaining({ firstName: 'Adaeze', lastName: '' })),
);
});

it('shows the reason when the account cannot be created', async () => {
post.mockRejectedValue(new Error('An account with this email already exists.'));
renderPage();
await screen.findByText('Finish setting up your account');
fill('Adaeze Okonkwo', 'ada@example.com', 'correct horse battery');
fireEvent.click(screen.getByRole('button', { name: /Create client account/ }));
expect(await screen.findByText('An account with this email already exists.')).toBeTruthy();
expect(screen.getByRole('button', { name: /Create client account/ })).toBeTruthy();
});

it('links back to sign in for people who already created an account', async () => {
renderPage();
await screen.findByText('Finish setting up your account');
const link = screen.getByRole('link', { name: 'Sign in' });
expect(link.getAttribute('href')).toBe('/login');
fireEvent.click(link);
expect(await screen.findByText('sign in page')).toBeTruthy();
});
});
