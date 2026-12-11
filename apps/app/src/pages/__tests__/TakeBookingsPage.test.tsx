import { afterEach, describe, expect, it, vi } from 'vitest';
import React from 'react';
import { Route, Routes } from 'react-router-dom';
import { cleanup, fireEvent, renderWithApp, screen } from '../../test/renderWithApp';

/** Profile first (§6.8): the one way into the practice. Only the network is stubbed. */
const post = vi.fn(async () => ({}));
vi.mock('../../utils/apiClient', async (importOriginal) => {
  const real = await importOriginal<typeof import('../../utils/apiClient')>();
  return { ...real, api: { ...real.api, post: (...a: unknown[]) => post(...(a as [])) } };
});
let profile: any;
const refreshProfile = vi.fn(async () => undefined);
vi.mock('../../context/AuthContext', async (importOriginal) => {
  const real = await importOriginal<typeof import('../../context/AuthContext')>();
  return { ...real, useAuth: () => ({ profile, refreshProfile }), useOptionalAuth: () => ({ profile, refreshProfile }) };
});
const { TakeBookingsPage } = await import('../practice/TakeBookingsPage');

afterEach(cleanup);

const app = () =>
  renderWithApp(
    <Routes>
      <Route path="/" element={<TakeBookingsPage />} />
      <Route path="/onboarding" element={<p>Set-up steps</p>} />
      <Route path="/dashboard" element={<p>Today</p>} />
    </Routes>,
  );

describe('Take bookings', () => {
  it('shows what booking brings and switches it on, into the set-up steps', async () => {
    profile = { onboardingIntent: 'PROFILE' };
    app();
    expect(screen.getByText('Paid when they book')).toBeTruthy();
    expect(screen.getByText('Assessments clients complete')).toBeTruthy();
    expect(screen.getByText('Forms and consent')).toBeTruthy();
    expect(screen.getByText('Encrypted clinical notes')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Switch on booking' }));
    expect(await screen.findByText('Set-up steps')).toBeTruthy();
    expect(post).toHaveBeenCalledWith('/v1/tenant/switch-on-booking', {});
  });

  it('sends a practice that already takes bookings to Today', async () => {
    profile = { onboardingIntent: 'PRACTICE' };
    app();
    expect(await screen.findByText('Today')).toBeTruthy();
  });
});
