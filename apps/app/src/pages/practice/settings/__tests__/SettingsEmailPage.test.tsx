import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import React from 'react';
import { act, cleanup, fireEvent, renderWithApp, screen, waitFor } from '../../../../test/renderWithApp';

const get = vi.fn();
const post = vi.fn();
const patch = vi.fn();
const del = vi.fn();
vi.mock('../../../../utils/apiClient', async (importOriginal) => {
  const real = await importOriginal<typeof import('../../../../utils/apiClient')>();
  return {
    ...real,
    api: {
      ...real.api,
      get: (...a: unknown[]) => get(...a),
      post: (...a: unknown[]) => post(...a),
      patch: (...a: unknown[]) => patch(...a),
      delete: (...a: unknown[]) => del(...a),
    },
  };
});

const { SettingsEmailPage } = await import('../SettingsEmailPage');

const platformView = {
  available: true,
  platformSender: 'notifications@therapysts.com',
  domain: null,
  sendingFrom: 'notifications@therapysts.com',
};

const domainView = {
  available: true,
  platformSender: 'notifications@therapysts.com',
  domain: 'mail.smiththerapy.com',
  status: 'PENDING',
  fromLocalPart: 'notifications',
  fromAddress: 'notifications@mail.smiththerapy.com',
  sendingFrom: 'notifications@mail.smiththerapy.com',
  records: [
    { purpose: 'SPF', type: 'TXT', name: 'mail.smiththerapy.com', value: 'v=spf1 include:_spf.resend.com ~all', status: 'NOT_FOUND' },
  ],
};

beforeEach(() => {
  get.mockReset();
  post.mockReset();
  patch.mockReset();
  del.mockReset();
  get.mockResolvedValue(platformView);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('the sending domain page', () => {
  it('shows the page heading and the platform sender it loads from the API', async () => {
    renderWithApp(<SettingsEmailPage />);
    expect(await screen.findByRole('heading', { name: 'Sending domain' })).toBeTruthy();
    expect(await screen.findByText('notifications@therapysts.com')).toBeTruthy();
    expect(screen.getByText(/Booking emails show your practice name/)).toBeTruthy();
    expect(screen.getByLabelText('Sending domain')).toBeTruthy();
    expect((screen.getByRole('button', { name: 'Use this domain' }) as HTMLButtonElement).disabled).toBe(true);
    expect(get).toHaveBeenCalledWith('/v1/tenant/sending-domain');
  });

  it('says plainly when sending from your own domain is not available yet', async () => {
    get.mockResolvedValue({ ...platformView, available: false });
    renderWithApp(<SettingsEmailPage />);
    expect(await screen.findByText('Sending from your own domain is not available yet.')).toBeTruthy();
    expect(screen.queryByLabelText('Sending domain')).toBeNull();
  });

  it('adds a domain and then shows the DNS records to add', async () => {
    post.mockResolvedValue(domainView);
    renderWithApp(<SettingsEmailPage />);
    const input = await screen.findByLabelText('Sending domain');
    fireEvent.change(input, { target: { value: 'mail.smiththerapy.com' } });
    const button = screen.getByRole('button', { name: 'Use this domain' }) as HTMLButtonElement;
    expect(button.disabled).toBe(false);
    fireEvent.click(button);
    expect((await screen.findAllByText('notifications@mail.smiththerapy.com')).length).toBeGreaterThan(0);
    expect(post).toHaveBeenCalledWith('/v1/tenant/sending-domain', { domain: 'mail.smiththerapy.com', fromLocalPart: 'notifications' });
    expect(screen.getByText('Checking DNS')).toBeTruthy();
    expect(screen.getByText('v=spf1 include:_spf.resend.com ~all')).toBeTruthy();
    expect(screen.getAllByText('mail.smiththerapy.com').length).toBeGreaterThan(0);
    expect(await screen.findByText('Domain added. Now add the DNS records below.')).toBeTruthy();
  });

  it('shows the API refusal when a domain cannot be added, and keeps the form', async () => {
    post.mockRejectedValue(new Error('That domain is already in use.'));
    renderWithApp(<SettingsEmailPage />);
    fireEvent.change(await screen.findByLabelText('Sending domain'), { target: { value: 'mail.smiththerapy.com' } });
    fireEvent.click(screen.getByRole('button', { name: 'Use this domain' }));
    expect(await screen.findByText('That domain is already in use.')).toBeTruthy();
    expect(screen.getByLabelText('Sending domain')).toBeTruthy();
  });

  it('checks the records again and shows the fresh status', async () => {
    get.mockResolvedValue(domainView);
    post.mockResolvedValue({ ...domainView, status: 'VERIFIED', records: [{ ...domainView.records[0], status: 'VERIFIED' }] });
    renderWithApp(<SettingsEmailPage />);
    fireEvent.click(await screen.findByRole('button', { name: 'Check again' }));
    expect(await screen.findByText('Verified')).toBeTruthy();
    expect(post).toHaveBeenCalledWith('/v1/tenant/sending-domain/verify', {});
    expect(screen.getByText('Found')).toBeTruthy();
    expect(await screen.findByText('Checked. The status below is current.')).toBeTruthy();
  });

  it('updates the sender name before the at sign', async () => {
    get.mockResolvedValue(domainView);
    patch.mockResolvedValue({ ...domainView, fromLocalPart: 'hello', fromAddress: 'hello@mail.smiththerapy.com' });
    renderWithApp(<SettingsEmailPage />);
    const input = await screen.findByLabelText(/Sender name before the @/);
    fireEvent.change(input, { target: { value: 'hello' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('hello@mail.smiththerapy.com')).toBeTruthy();
    expect(patch).toHaveBeenCalledWith('/v1/tenant/sending-domain', { fromLocalPart: 'hello' });
    expect(screen.getByRole('button', { name: 'Save' })).toBeTruthy();
    expect(await screen.findByText('Sender updated')).toBeTruthy();
  });

  it('removes the domain after confirming, and offers the form again', async () => {
    get.mockResolvedValue(domainView);
    del.mockResolvedValue(platformView);
    vi.stubGlobal('confirm', vi.fn(() => true));
    renderWithApp(<SettingsEmailPage />);
    fireEvent.click(await screen.findByRole('button', { name: 'Remove' }));
    expect(await screen.findByLabelText('Sending domain')).toBeTruthy();
    expect(del).toHaveBeenCalledWith('/v1/tenant/sending-domain');
    expect(await screen.findByText('Domain removed')).toBeTruthy();
  });

  it('keeps the domain when removal is cancelled', async () => {
    get.mockResolvedValue(domainView);
    vi.stubGlobal('confirm', vi.fn(() => false));
    renderWithApp(<SettingsEmailPage />);
    fireEvent.click(await screen.findByRole('button', { name: 'Remove' }));
    await waitFor(() => expect(screen.getAllByText('notifications@mail.smiththerapy.com').length).toBeGreaterThan(0));
    expect(del).not.toHaveBeenCalled();
  });

  it('still shows the page heading when the API cannot be reached', async () => {
    get.mockRejectedValue(new Error('Network down'));
    renderWithApp(<SettingsEmailPage />);
    await act(async () => {
      await Promise.resolve();
    });
    expect(screen.getByRole('heading', { name: 'Sending domain' })).toBeTruthy();
    expect(screen.queryByText(/currently go out from/)).toBeNull();
    expect(screen.queryByLabelText('Sending domain')).toBeNull();
  });
});
