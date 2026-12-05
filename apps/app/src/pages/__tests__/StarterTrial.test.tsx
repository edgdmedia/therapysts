import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import React from 'react';
import { cleanup, fireEvent, renderWithApp, screen, waitFor } from '../../test/renderWithApp';

/* Feedback #23: the free plan offers Starter for 14 days, no card. Only the network is stubbed. */
let summary: any;
const get = vi.fn();
const post = vi.fn();
vi.mock('../../utils/apiClient', async (importOriginal) => {
  const real = await importOriginal<typeof import('../../utils/apiClient')>();
  return { ...real, api: { ...real.api, get: (...a: unknown[]) => get(...a), post: (...a: unknown[]) => post(...a) } };
});
const { SubscriptionSettingsPage } = await import('../practice/settings/SubscriptionSettingsPage');

const ENTITLEMENTS = {
  tier: 'FREE', tierName: 'Free', upgradeTo: 'STARTER', upgradeToName: 'Starter',
  entitlements: { monthlyBookingLimit: 10, platformFeeBps: 0 },
  usage: { bookingsThisMonth: 0, bookingLimitReached: false },
};
const free = (over = {}) => ({ subscription: { subscriptionTier: 'FREE', nextBillingDate: null, nextChargeAmount: '₦0', complimentaryUntil: null, trialAvailable: true, ...over }, history: [] });

beforeEach(() => get.mockImplementation(async (path: string) => {
  if (path === '/v1/billing/summary') return summary;
  if (path === '/v1/billing/plans') return [{ tier: 'STARTER', name: 'Starter', price: '₦5,000' }];
  if (path === '/v1/tenant/entitlements') return ENTITLEMENTS;
  return {};
}));
afterEach(() => {
  cleanup();
  post.mockReset();
});

describe('the Starter trial', () => {
  it('starts from the free plan and then shows when it ends', async () => {
    summary = free();
    post.mockImplementation(async () => {
      summary = free({ subscriptionTier: 'STARTER', trialAvailable: false, onTrial: true, complimentaryUntil: '2026-12-18T12:00:00.000Z' });
      return { complimentaryUntil: '2026-12-18T12:00:00.000Z' };
    });
    renderWithApp(<SubscriptionSettingsPage />);
    fireEvent.click(await screen.findByRole('button', { name: 'Try Starter free for 14 days' }));
    await waitFor(() => expect(post).toHaveBeenCalledWith('/v1/billing/trial', {}));
    expect(await screen.findByText(/Your Starter trial: free until 18 Dec 2026/)).toBeTruthy();
  });

  it('is not offered once used', async () => {
    summary = free({ trialAvailable: false });
    renderWithApp(<SubscriptionSettingsPage />);
    await screen.findByText("You're on the free plan");
    expect(screen.queryByRole('button', { name: /Try Starter/ })).toBeNull();
  });
});
