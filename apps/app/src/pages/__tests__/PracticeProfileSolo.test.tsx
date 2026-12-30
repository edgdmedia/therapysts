import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import React from 'react';
import { cleanup, fireEvent, renderWithApp, screen, waitFor } from '../../test/renderWithApp';

/* One page for solo therapists: once the profile is the page, this screen holds only business details. Only the network is stubbed. */
let brand: Record<string, unknown> = {};
let own: Record<string, unknown> | null = null;
let refusal: Error | null = null;
const get = vi.fn(async (url: string) => (url === '/v1/practitioner-profile/me' ? own : brand));
const patch = vi.fn(async (url: string, body: Record<string, unknown>): Promise<unknown> => {
  if (refusal) throw refusal;
  // The API decides onePage from the choice and the published profile.
  if (url === '/v1/tenant/home-page') brand = { ...brand, homePage: body.homePage, onePage: body.homePage === 'PROFILE' && own?.status === 'PUBLISHED' };
  return {};
});
vi.mock('../../utils/apiClient', async (importOriginal) => {
  const real = await importOriginal<typeof import('../../utils/apiClient')>();
  return { ...real, api: { ...real.api, get: (u: string) => get(u), patch: (u: string, b: any) => patch(u, b) } };
});
const { PracticeProfilePage } = await import('../practice/settings/PracticeProfilePage');

const SEPARATE = { name: 'Keep a separate practice page' };
const USE_PROFILE = { name: 'Use my profile for my practice page' };
const SOLO = { name: 'Ada Practice', solo: true, onePage: false, homePage: null, useProfileForPractice: true, homeLayoutKey: 'classic', showReviewsOnHome: false, welcomeTitle: 'Hello', tagline: 'Old line', welcomeMessage: 'Old words', primaryColor: '#0F3A53', fromProfile: {} };
const LIVE = { ...SOLO, onePage: true };
const pageFields = () => ['Welcome headline', 'Tagline', 'Welcome message', 'LOOK', 'Template', 'Show reviews on your homepage', 'Hero photo'].filter((t) => screen.queryByText(t));
const open = async (b: Record<string, unknown>) => {
  brand = b;
  renderWithApp(<PracticeProfilePage />);
  await screen.findByDisplayValue(String(b.name));
};
const saved = async () => {
  fireEvent.click(screen.getByRole('button', { name: /Save changes/ }));
  await waitFor(() => expect(patch).toHaveBeenCalledWith('/v1/tenant/brand', expect.anything()));
  return patch.mock.calls.find(([url]) => url === '/v1/tenant/brand')![1];
};

beforeEach(() => {
  refusal = null;
  own = { status: 'PUBLISHED', themeKey: 'calm', brandColor: null };
  patch.mockClear();
});
afterEach(cleanup);

describe('Practice profile for a solo therapist', () => {
  it('shows only business details once the profile is the page', async () => {
    await open(LIVE);
    for (const label of ['Practice name', 'Short name', 'Public email', 'Phone', 'Practice category']) expect(screen.getByText(label)).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Locations' })).toBeTruthy();
    expect(pageFields()).toEqual([]);
    expect(screen.getByText('Clients see your profile')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'My profile' }).getAttribute('href')).toBe('/dashboard/profile');
  });

  it('keeps every field until the profile is published', async () => {
    own = { status: 'DRAFT', themeKey: 'calm', brandColor: null };
    await open(SOLO);
    expect(pageFields()).toHaveLength(7);
    expect(screen.queryByText('Clients see your profile')).toBeNull();
    expect(screen.getByText(/Once you publish/)).toBeTruthy();
  });

  it('turning on "Keep a separate practice page" brings the fields back, and off hides them again', async () => {
    await open(LIVE);
    fireEvent.click(screen.getByRole('switch', SEPARATE));
    await waitFor(() => expect(patch).toHaveBeenCalledWith('/v1/tenant/home-page', { homePage: 'PRACTICE' }));
    await waitFor(() => expect(pageFields()).toHaveLength(7));
    fireEvent.click(screen.getByRole('switch', SEPARATE));
    await waitFor(() => expect(patch).toHaveBeenCalledWith('/v1/tenant/home-page', { homePage: 'PROFILE' }));
    await waitFor(() => expect(pageFields()).toEqual([]));
  });

  it('keeps what was typed when the switch changes', async () => {
    await open(LIVE);
    fireEvent.change(screen.getByDisplayValue('Ada Practice'), { target: { value: 'Ada Rooms' } });
    fireEvent.click(screen.getByRole('switch', SEPARATE));
    await waitFor(() => expect(pageFields()).toHaveLength(7));
    expect(screen.getByDisplayValue('Ada Rooms')).toBeTruthy();
  });

  it('puts the switch back and says why when the change is refused', async () => {
    await open(LIVE);
    refusal = new Error('Only the practice owner can do that');
    fireEvent.click(screen.getByRole('switch', SEPARATE));
    expect(await screen.findByText('Only the practice owner can do that')).toBeTruthy();
    expect(screen.getByRole('switch', SEPARATE).getAttribute('aria-checked')).toBe('false');
    expect(pageFields()).toEqual([]);
  });

  it('offers "Use my profile for my practice page" only inside the separate page option', async () => {
    await open(SOLO);
    expect(screen.queryByRole('switch', USE_PROFILE)).toBeNull();
    fireEvent.click(screen.getByRole('switch', SEPARATE));
    fireEvent.click(await screen.findByRole('switch', USE_PROFILE));
    expect((await saved()).useProfileForPractice).toBe(false);
  });

  it('shows what the profile fills in where a field is empty', async () => {
    await open({ ...SOLO, homePage: 'PRACTICE', tagline: '', welcomeMessage: '', fromProfile: { tagline: 'Calm support', welcomeMessage: 'I help adults with anxiety.' } });
    expect(screen.getByPlaceholderText('From your profile: Calm support')).toBeTruthy();
    expect(screen.getByPlaceholderText('From your profile: I help adults with anxiety.')).toBeTruthy();
  });

  it('never sends hidden fields when saving', async () => {
    await open({ ...LIVE, share: { kind: 'PROFILE', handle: 'ada-obi' } });
    const sent = await saved();
    expect(sent.name).toBe('Ada Practice');
    for (const key of ['welcomeTitle', 'tagline', 'welcomeMessage', 'primaryColor', 'homeLayoutKey', 'showReviewsOnHome', 'homeHeroImageUrl', 'useProfileForPractice', 'homePage', 'onePage', 'share', 'solo', 'fromProfile']) {
      expect(sent).not.toHaveProperty(key);
    }
  });

  it('shows a clinic everything, with neither switch', async () => {
    await open({ ...SOLO, name: 'Calm Clinic', solo: false });
    expect(pageFields()).toHaveLength(7);
    expect(screen.queryByRole('switch', SEPARATE)).toBeNull();
    expect(screen.queryByRole('switch', USE_PROFILE)).toBeNull();
  });
});
