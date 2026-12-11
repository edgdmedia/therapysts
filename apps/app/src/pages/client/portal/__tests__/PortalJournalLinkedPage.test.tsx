import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import React from 'react';
import { Route, Routes, useSearchParams } from 'react-router-dom';
import { renderWithApp, screen, cleanup } from '../../../../test/renderWithApp';

const apiPost = vi.fn();
vi.mock('../../../../utils/apiClient', () => ({
  getSubdomainTenantSlug: () => null,
  api: { get: vi.fn(), post: (...a: unknown[]) => apiPost(...a), put: vi.fn(), patch: vi.fn(), delete: vi.fn(), baseUrl: '' },
  apiRequest: vi.fn(),
  getBookingUrl: (slug: string) => `https://${slug}.unclutterdesk.com`,
  getAppType: () => 'booking',
  TENANT_SLUG: 'dr-smith',
  API_BASE: '',
}));

const { PortalJournalLinkedPage } = await import('../PortalJournalLinkedPage');

function RecapStub() {
  const [params] = useSearchParams();
  return <p>{`recap journal=${params.get('journal')}`}</p>;
}

function renderLinked(path: string) {
  return renderWithApp(
    <Routes>
      <Route path="/portal/journal/linked" element={<PortalJournalLinkedPage />} />
      <Route path="/portal/sessions/:id/recap" element={<RecapStub />} />
      <Route path="/portal/sessions" element={<p>sessions list</p>} />
    </Routes>,
    { route: path },
  );
}

beforeEach(() => { apiPost.mockReset(); });
afterEach(cleanup);

describe('back from Unclutter Journal', () => {
  it('says it is connecting her Journal before the answer comes back', async () => {
    apiPost.mockReturnValue(new Promise(() => undefined));
    renderLinked('/portal/journal/linked?code=one-time&state=nonce-1');
    expect(await screen.findByText(/Connecting your Journal/)).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Unclutter Journal' })).toBeTruthy();
  });

  it('finishes the link once and returns to her recap, saying it was added', async () => {
    apiPost.mockResolvedValue({ bookingId: '900', linked: true, added: true, message: null });
    renderLinked('/portal/journal/linked?code=one-time&state=nonce-1');
    expect(await screen.findByText('recap journal=added')).toBeTruthy();
    expect(apiPost).toHaveBeenCalledTimes(1);
    expect(apiPost).toHaveBeenCalledWith('/v1/consult/portal/journal/link', { state: 'nonce-1', code: 'one-time' });
  });

  it('returns saying only that her Journal is linked when nothing was added', async () => {
    apiPost.mockResolvedValue({ bookingId: '900', linked: true, added: false, message: null });
    renderLinked('/portal/journal/linked?code=one-time&state=nonce-1');
    expect(await screen.findByText('recap journal=linked')).toBeTruthy();
    expect(apiPost).toHaveBeenCalledWith('/v1/consult/portal/journal/link', { state: 'nonce-1', code: 'one-time' });
  });

  it('records that she said no instead of sending a code', async () => {
    apiPost.mockResolvedValue({ bookingId: '900', linked: false, added: false, message: null });
    renderLinked('/portal/journal/linked?error=declined&state=nonce-1');
    expect(await screen.findByText('recap journal=declined')).toBeTruthy();
    expect(apiPost).toHaveBeenCalledWith('/v1/consult/portal/journal/link', { state: 'nonce-1', error: 'declined' });
  });

  it('explains an expired link and offers the way back to her sessions', async () => {
    apiPost.mockRejectedValue(new Error('This link has expired or was already used. Go back to your recap and try again.'));
    renderLinked('/portal/journal/linked?code=x&state=old');
    expect((await screen.findByRole('alert')).textContent).toMatch(/expired/);
    const back = screen.getByRole('link', { name: 'Back to my sessions' });
    expect(back.getAttribute('href')).toBe('/portal/sessions?view=past');
  });

  it('explains an incomplete link without calling the server', async () => {
    renderLinked('/portal/journal/linked?code=one-time');
    expect((await screen.findByRole('alert')).textContent).toBe('This link is incomplete. Go back to your recap and try again.');
    expect(apiPost).not.toHaveBeenCalled();
    expect(screen.getByRole('link', { name: 'Back to my sessions' }).getAttribute('href')).toBe('/portal/sessions?view=past');
  });

  it('does not break when the failure is not an error she can read', async () => {
    apiPost.mockRejectedValue('network down');
    renderLinked('/portal/journal/linked?code=x&state=nonce-1');
    expect((await screen.findByRole('alert')).textContent).toBe('Your Journal could not be connected. Go back to your recap and try again.');
  });
});
