import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import React from 'react';
import { Routes, Route } from 'react-router-dom';
import { cleanup, fireEvent, renderWithApp, screen, waitFor } from '../../../test/renderWithApp';

const loginAdmin = vi.fn();
const state = vi.hoisted(() => ({ isLoading: false }));
vi.mock('../../../context/AuthContext', async (importOriginal) => {
const real = await importOriginal<typeof import('../../../context/AuthContext')>();
return { ...real, useAuth: () => ({ loginAdmin, isLoading: state.isLoading }) };
});
const { PlatformAdminLoginPage } = await import('../PlatformAdminLoginPage');

function renderPage() {
return renderWithApp(
<Routes>
<Route path="/admin/login" element={<PlatformAdminLoginPage />} />
<Route path="/admin" element={<p>Platform overview</p>} />
</Routes>,
{ route: '/admin/login' },
);
}

beforeEach(() => {
loginAdmin.mockReset();
loginAdmin.mockResolvedValue({ id: '1', type: 'platform_admin' });
state.isLoading = false;
});
afterEach(() => {
cleanup();
vi.clearAllMocks();
});

describe('platform admin sign in', () => {
it('shows the staff-only sign in and takes you into the console', async () => {
renderPage();
expect(screen.getByText('Admin sign in')).toBeTruthy();
expect(screen.getByText('Restricted to Therapysts staff managing practice tenants.')).toBeTruthy();
expect(screen.getByRole('link', { name: /Back to practice sign in/ }).getAttribute('href')).toBe('/login');

fireEvent.change(screen.getByLabelText('Email address'), { target: { value: 'admin@example.com' } });
fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'correct horse battery staple' } });
fireEvent.click(screen.getByRole('button', { name: 'Enter console' }));

await waitFor(() => expect(loginAdmin).toHaveBeenCalledWith('admin@example.com', 'correct horse battery staple'));
expect(await screen.findByText('Platform overview')).toBeTruthy();
});

it('explains when the sign in is refused and stays on the page', async () => {
loginAdmin.mockRejectedValue(new Error('Those details do not match a platform admin.'));
renderPage();
fireEvent.change(screen.getByLabelText('Email address'), { target: { value: 'admin@example.com' } });
fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'wrong-password' } });
fireEvent.click(screen.getByRole('button', { name: 'Enter console' }));

expect(await screen.findByText('Those details do not match a platform admin.')).toBeTruthy();
expect(screen.getByLabelText('Email address')).toBeTruthy();
expect(screen.getByRole('button', { name: 'Enter console' })).toBeTruthy();
});

it('shows and hides the password you typed', () => {
renderPage();
const password = screen.getByLabelText('Password') as HTMLInputElement;
fireEvent.change(password, { target: { value: 'secret-password' } });
expect(password.getAttribute('type')).toBe('password');
fireEvent.click(screen.getByRole('button', { name: 'Toggle password visibility' }));
expect(password.getAttribute('type')).toBe('text');
expect(password.value).toBe('secret-password');
fireEvent.click(screen.getByRole('button', { name: 'Toggle password visibility' }));
expect(password.getAttribute('type')).toBe('password');
});

it('disables the button while signing in', () => {
state.isLoading = true;
renderPage();
expect((screen.getByRole('button', { name: /Signing in/ }) as HTMLButtonElement).disabled).toBe(true);
});
});
