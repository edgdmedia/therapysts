import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import React from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import { cleanup, fireEvent, renderWithApp, screen, waitFor } from '../../../test/renderWithApp';

const get = vi.fn();
const register = vi.fn();
vi.mock('../../../utils/apiClient', async (importOriginal) => {
const real = await importOriginal<typeof import('../../../utils/apiClient')>();
return { ...real, api: { ...real.api, get: (...a: unknown[]) => get(...a) } };
});
vi.mock('../../../context/AuthContext', async (importOriginal) => {
const real = await importOriginal<typeof import('../../../context/AuthContext')>();
return { ...real, useAuth: () => ({ register, isLoading: false }) };
});

const { SignupPage } = await import('../SignupPage');

const NOTICE = {
key: 'staff',
version: '2026-12-01',
heading: 'Where your data is stored.',
body: 'Therapysts stores your account data on servers in Germany.',
checkboxes: [{ type: 'transfer_staff', label: 'I consent to my personal data being transferred outside Nigeria as described above.' }],
footer: null,
hash: 'h',
};

const STRONG = 'Str0ng!pass';

function VerifyLanded() {
const l = useLocation();
const state = l.state as { email?: string } | null;
return <p>verify your email for {state?.email ?? 'nobody'}</p>;
}

function renderPage(route = '/auth/signup') {
return renderWithApp(
<Routes>
<Route path="/auth/signup" element={<SignupPage />} />
<Route path="/verify-email" element={<VerifyLanded />} />
</Routes>,
{ route },
);
}

function fillForm() {
fireEvent.change(screen.getByLabelText('Practice / clinic name'), { target: { value: 'Ada Wellness' } });
fireEvent.change(screen.getByLabelText('Your full name'), { target: { value: 'Adaeze Okonkwo' } });
fireEvent.change(screen.getByLabelText('Work email address'), { target: { value: 'ada@example.com' } });
fireEvent.change(screen.getByLabelText('Password'), { target: { value: STRONG } });
}

async function tickConsent() {
fireEvent.click(await screen.findByLabelText(/transferred outside Nigeria/));
}

function submit() {
fireEvent.submit(screen.getByRole('button', { name: /Create practice workspace/ }).closest('form')!);
}

beforeEach(() => {
get.mockReset().mockImplementation(async (url: string) => {
if (url === '/v1/consents/notice/staff') return NOTICE;
if (url.startsWith('/v1/invites/check/')) return { code: 'DESK-AB12-CD34', tier: 'PRO', durationDays: 30 };
return {};
});
register.mockReset().mockResolvedValue({ email_sent: true });
});
afterEach(() => {
cleanup();
sessionStorage.clear();
});

describe('practice signup page', () => {
it('shows the create your workspace form with the solo therapist choice on', async () => {
renderPage();
expect(await screen.findByText('Create your workspace')).toBeTruthy();
expect(screen.getByText(/Setup your portal in under 2 minutes/)).toBeTruthy();
expect((screen.getByRole('button', { name: /Solo therapist/ }) as HTMLButtonElement).getAttribute('aria-pressed')).toBe('true');
expect((screen.getByRole('button', { name: /Practice \/ clinic/ }) as HTMLButtonElement).getAttribute('aria-pressed')).toBe('false');
for (const label of ['Practice / clinic name', 'Your full name', 'Work email address', 'Password']) {
expect(screen.getByLabelText(label)).toBeTruthy();
}
expect(screen.getByRole('button', { name: /Create practice workspace/ })).toBeTruthy();
expect(screen.getByRole('link', { name: 'Terms of Service' }).getAttribute('target')).toBe('_blank');
expect(screen.getByRole('link', { name: 'Privacy Policy' }).getAttribute('target')).toBe('_blank');
});

it('shows the also provide services choice when the practice choice is picked', async () => {
renderPage();
await screen.findByText('Create your workspace');
expect(screen.queryByText("I'll also provide services myself")).toBeNull();
fireEvent.click(screen.getByRole('button', { name: /Practice \/ clinic/ }));
expect((screen.getByRole('button', { name: /Practice \/ clinic/ }) as HTMLButtonElement).getAttribute('aria-pressed')).toBe('true');
expect(screen.getByText("I'll also provide services myself")).toBeTruthy();
fireEvent.click(screen.getByText("I'll also provide services myself"));
});

it('shows the password rules as they are met while typing', async () => {
renderPage();
await screen.findByText('Create your workspace');
expect(screen.queryByText('At least 8 characters')).toBeNull();
fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'abc' } });
expect(screen.getByText('At least 8 characters')).toBeTruthy();
expect(screen.getByText('One uppercase letter (A–Z)')).toBeTruthy();
fireEvent.change(screen.getByLabelText('Password'), { target: { value: STRONG } });
expect(screen.getByText('One number (0–9)')).toBeTruthy();
expect(screen.getByText('One special character (!@#$%…)')).toBeTruthy();
});

it('refuses a password that misses a rule before creating anything', async () => {
renderPage();
await screen.findByText('Create your workspace');
fillForm();
fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'password1' } });
fireEvent.click(screen.getByLabelText(/I agree to the/));
await tickConsent();
submit();
expect(await screen.findByText('Your password does not meet all the requirements below.')).toBeTruthy();
expect(register).not.toHaveBeenCalled();
});

it('refuses to create a practice until the terms are agreed', async () => {
renderPage();
await screen.findByText('Create your workspace');
fillForm();
await tickConsent();
submit();
expect(await screen.findByText('You must agree to the Terms of Service to create a practice.')).toBeTruthy();
expect(register).not.toHaveBeenCalled();
});

it('refuses to create a practice until the data notice box is ticked', async () => {
renderPage();
await screen.findByText('Create your workspace');
fillForm();
const box = (await screen.findByLabelText(/transferred outside Nigeria/)) as HTMLInputElement;
expect(box.checked).toBe(false);
fireEvent.click(screen.getByLabelText(/I agree to the/));
submit();
expect(await screen.findByText(/tick the box to continue/)).toBeTruthy();
expect(register).not.toHaveBeenCalled();
});

it('creates the workspace with the name split into first and last name, then goes to verify email', async () => {
renderPage();
await screen.findByText('Create your workspace');
fillForm();
fireEvent.click(screen.getByLabelText(/I agree to the/));
await tickConsent();
submit();
await waitFor(() =>
expect(register).toHaveBeenCalledWith({
firstName: 'Adaeze',
lastName: 'Okonkwo',
email: 'ada@example.com',
password: STRONG,
practiceName: 'Ada Wellness',
persona: 'therapist',
alsoTherapist: undefined,
inviteCode: undefined,
consent: { version: '2026-12-01', accepted: ['transfer_staff'] },
}),
);
expect(await screen.findByText('verify your email for ada@example.com')).toBeTruthy();
});

it('sends the practice choices when the practice choice and also provide services are picked', async () => {
renderPage();
await screen.findByText('Create your workspace');
fireEvent.click(screen.getByRole('button', { name: /Practice \/ clinic/ }));
fireEvent.click(screen.getByText("I'll also provide services myself"));
fillForm();
fireEvent.click(screen.getByLabelText(/I agree to the/));
await tickConsent();
submit();
await waitFor(() =>
expect(register).toHaveBeenCalledWith(expect.objectContaining({ persona: 'practice', alsoTherapist: true })),
);
});

it('shows the reason when signup is refused', async () => {
register.mockRejectedValue(new Error('An account with this email already exists. Please log in or reset your password.'));
renderPage();
await screen.findByText('Create your workspace');
fillForm();
fireEvent.click(screen.getByLabelText(/I agree to the/));
await tickConsent();
submit();
expect(await screen.findByText(/already exists/)).toBeTruthy();
expect(screen.getByText('Create your workspace')).toBeTruthy();
});

it('reveals the invite code field and shows what the code unlocks', async () => {
renderPage();
await screen.findByText('Create your workspace');
fireEvent.click(screen.getByRole('button', { name: 'Have an invite code?' }));
fireEvent.change(screen.getByLabelText('Invite code'), { target: { value: 'desk-ab12-cd34' } });
expect((screen.getByLabelText('Invite code') as HTMLInputElement).value).toBe('DESK-AB12-CD34');
expect(await screen.findByText('Pro plan free for 30 days.')).toBeTruthy();
await waitFor(() => expect(get).toHaveBeenCalledWith('/v1/invites/check/DESK-AB12-CD34'));
});

it('shows the reason when an invite code is not valid', async () => {
get.mockImplementation(async (url: string) => {
if (url === '/v1/consents/notice/staff') return NOTICE;
throw new Error('That invite code is not valid.');
});
renderPage();
await screen.findByText('Create your workspace');
fireEvent.click(screen.getByRole('button', { name: 'Have an invite code?' }));
fireEvent.change(screen.getByLabelText('Invite code'), { target: { value: 'DESK-XXXX-XXXX' } });
expect(await screen.findByText('That invite code is not valid.')).toBeTruthy();
});

it('prefills an invite code from the link and looks it up', async () => {
renderPage('/auth/signup?invite=DESK-AB12-CD34');
expect(await screen.findByText('Create your workspace')).toBeTruthy();
expect((screen.getByLabelText('Invite code') as HTMLInputElement).value).toBe('DESK-AB12-CD34');
expect(await screen.findByText('Pro plan free for 30 days.')).toBeTruthy();
});

it('remembers the plan from the link for the next step', async () => {
renderPage('/auth/signup?plan=pro');
expect(await screen.findByText('Create your workspace')).toBeTruthy();
expect(sessionStorage.getItem('onboarding_plan')).toBe('pro');
});

it('links to log in and to a free profile instead', async () => {
renderPage();
await screen.findByText('Create your workspace');
expect(screen.getByRole('link', { name: 'Log in' }).getAttribute('href')).toBe('/login');
expect(screen.getByRole('link', { name: 'Create a free profile instead' }).getAttribute('href')).toBe('/signup?intent=profile');
});
});
