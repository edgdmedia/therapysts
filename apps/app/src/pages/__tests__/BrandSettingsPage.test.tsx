import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import React from 'react';
import { cleanup, fireEvent, renderWithApp, screen, waitFor } from '../../test/renderWithApp';

const get = vi.fn();
const patch = vi.fn();
const post = vi.fn();
vi.mock('../../utils/apiClient', async (importOriginal) => {
  const real = await importOriginal<typeof import('../../utils/apiClient')>();
  return {
    ...real,
    api: { get: (...a: unknown[]) => get(...a), patch: (...a: unknown[]) => patch(...a), post: (...a: unknown[]) => post(...a) },
  };
});
vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({ profile: { id: '55', type: 'therapist', tenantId: '27', tenantSlug: 'edgdmedia-3663', plan: 'PRO' }, refreshProfile: vi.fn() }),
}));
const { BrandSettingsPage } = await import('../practice/settings/BrandSettingsPage');

const saved = {
  name: 'EDGD Media',
  slug: 'edgdmedia',
  primaryColor: '#1E1B4B',
  secondaryColor: '#3B82F6',
  logoUrl: 'data:image/png;base64,QUJD',
  customDomain: null,
  customDomainStatus: 'PENDING',
  customDomainTarget: null,
  publicEmail: 'hello@edgd.ng',
};

beforeEach(() => {
  get.mockReset();
  patch.mockReset();
  post.mockReset();
  get.mockImplementation(async (url: string) => (url === '/v1/tenant/brand' ? saved : []));
  patch.mockResolvedValue({});
});
afterEach(cleanup);

describe('Brand settings', () => {
  // Without the slug the preview asked the public endpoints for no practice: a 404 each.
  it('does not load the booking preview before the practice slug is known', async () => {
    get.mockImplementation((url: string) => (url === '/v1/tenant/brand' ? new Promise(() => {}) : Promise.resolve([])));
    renderWithApp(<BrandSettingsPage />);
    await new Promise((r) => setTimeout(r, 50));
    expect(get.mock.calls.map((c) => c[0]).filter((u: string) => u.includes('/public/'))).toEqual([]);
  });

  it("shows what setup saved: logo, colours and booking link", async () => {
    renderWithApp(<BrandSettingsPage />);
    expect(((await screen.findByLabelText('Primary colour')) as HTMLInputElement).value.toLowerCase()).toBe('#1e1b4b');
    expect((screen.getByLabelText('Accent colour') as HTMLInputElement).value.toLowerCase()).toBe('#3b82f6');
    expect((screen.getByRole('img', { name: 'Practice logo' }) as HTMLImageElement).src).toBe(saved.logoUrl);
  });

  it("shows the link to share: a solo therapist's profile", async () => {
    get.mockImplementation(async (url: string) => (url === '/v1/tenant/brand' ? { ...saved, share: { kind: 'PROFILE', handle: 'ada-obi' } } : []));
    renderWithApp(<BrandSettingsPage />);
    expect(((await screen.findByLabelText('Your link')) as HTMLInputElement).value).toBe('https://therapysts.com/ada-obi');
  });

  it('points to My profile for colours when the profile is the page', async () => {
    get.mockImplementation(async (url: string) => (url === '/v1/tenant/brand' ? { ...saved, onePage: true } : []));
    renderWithApp(<BrandSettingsPage />);
    expect((await screen.findByRole('link', { name: 'My profile' })).getAttribute('href')).toBe('/dashboard/profile');
    expect(screen.queryByLabelText('Primary colour')).toBeNull();
    expect(screen.queryByLabelText('Accent colour')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Save brand' }));
    await waitFor(() => expect(patch).toHaveBeenCalled());
    expect(patch.mock.calls[0][1]).not.toHaveProperty('primaryColor');
    expect(patch.mock.calls[0][1]).not.toHaveProperty('secondaryColor');
  });

  it('saves new colours and a removed logo', async () => {
    renderWithApp(<BrandSettingsPage />);
    fireEvent.change(await screen.findByLabelText('Primary colour'), { target: { value: '#112233' } });
    fireEvent.click(screen.getByRole('button', { name: 'Remove logo' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save brand' }));
    await waitFor(() =>
      expect(patch).toHaveBeenCalledWith('/v1/tenant/brand', expect.objectContaining({ primaryColor: '#112233', secondaryColor: '#3B82F6', logoUrl: null })),
    );
  });

  // GEN-04: the address and email pages moved to their own tabs; the Brand
  // page is colour, logo, name and the live booking preview — nothing else.
  it('no longer carries the booking link, the custom domain or the sending domain', async () => {
    renderWithApp(<BrandSettingsPage />);
    await screen.findByLabelText('Primary colour');
    expect(screen.queryByLabelText('Booking link')).toBeNull();
    expect(screen.queryByRole('button', { name: /save domain/i })).toBeNull();
    expect(screen.queryByText(/coming soon/i)).toBeNull();
    expect(screen.queryByText(/Sending domain/i)).toBeNull();
  });
});

