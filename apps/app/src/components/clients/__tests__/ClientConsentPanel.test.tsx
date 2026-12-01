import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import React from 'react';
import { cleanup, fireEvent, renderWithApp, screen, waitFor } from '../../../test/renderWithApp';

const get = vi.fn();
const post = vi.fn();
vi.mock('../../../utils/apiClient', async (importOriginal) => {
  const real = await importOriginal<typeof import('../../../utils/apiClient')>();
  return { ...real, api: { ...real.api, get: (...a: unknown[]) => get(...a), post: (...a: unknown[]) => post(...a) } };
});
const { ClientConsentPanel } = await import('../ClientConsentPanel');

const PENDING = { consentPending: true, held: [], allowPublicJitsi: false, history: [] };
const GIVEN = {
  consentPending: false,
  held: ['health_client', 'transfer_client'],
  allowPublicJitsi: false,
  history: [
    { id: '1', consentType: 'health_client', noticeVersion: 'health_client@2026-12-01', method: 'checkbox_booking', note: null, givenAt: '2026-12-01T10:00:00Z', withdrawnAt: null, withdrawalNote: null },
    { id: '2', consentType: 'transfer_client', noticeVersion: 'transfer_client@2026-12-01', method: 'checkbox_booking', note: null, givenAt: '2026-12-01T10:00:00Z', withdrawnAt: null, withdrawalNote: null },
  ],
};

beforeEach(() => {
  get.mockReset();
  post.mockReset().mockResolvedValue({ ok: true });
});
afterEach(cleanup);

describe('the client consent panel', () => {
  it('flags a client the practice added as consent pending', async () => {
    get.mockResolvedValue(PENDING);
    renderWithApp(<ClientConsentPanel clientId="50" />);
    expect(await screen.findByText('Consent pending.')).toBeTruthy();
    expect(screen.getByText('No consent recorded yet.')).toBeTruthy();
  });

  it('records consent collected on paper, and will not save without a note', async () => {
    get.mockResolvedValue(PENDING);
    renderWithApp(<ClientConsentPanel clientId="50" />);
    fireEvent.click(await screen.findByRole('button', { name: 'Record consent' }));
    const save = screen.getByRole('button', { name: 'Save' }) as HTMLButtonElement;
    expect(save.disabled).toBe(true);
    fireEvent.change(screen.getByLabelText(/How was it collected/), { target: { value: 'Paper form signed in clinic' } });
    fireEvent.click(save);
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith('/v1/consents/clients/50/record', { types: ['health_client', 'transfer_client'], note: 'Paper form signed in clinic' }),
    );
  });

  it('records a withdrawal of one consent, with how it was withdrawn', async () => {
    get.mockResolvedValue(GIVEN);
    renderWithApp(<ClientConsentPanel clientId="50" />);
    fireEvent.click(await screen.findByRole('button', { name: 'Record consent withdrawal' }));
    fireEvent.click(screen.getByLabelText('Health information recorded'));
    fireEvent.change(screen.getByLabelText(/How did the client withdraw/), { target: { value: 'Asked by phone' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(post).toHaveBeenCalledWith('/v1/consents/clients/50/withdraw', { type: 'health_client', note: 'Asked by phone' }));
  });
});
