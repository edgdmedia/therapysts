import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import React from 'react';
import { cleanup, fireEvent, renderWithApp, screen, waitFor } from '../../../../test/renderWithApp';

/* Publishing a draft also settles how clients book. The real editor; only the network is stubbed. */
const calls: string[] = [];
let booking: Record<string, unknown>;
let checklist: Record<string, unknown>;
let desk: boolean;
let refuseBooking: boolean;
let refusePublish: boolean;
const PROFILE = {
  id: '1', handle: 'ada-obi', status: 'DRAFT', kind: 'COUNSELLOR', templateKey: null, themeKey: 'calm', layoutKey: 'classic', brandColor: null,
  displayName: 'Ada Obi', pronouns: null, photoKey: null, headline: 'Calm support', about: 'x'.repeat(160), approach: null, credentialsText: null, city: null,
  countryCode: 'NG', offersOnline: true, offersInPerson: false, acceptingClients: true, faithIntegration: null, supervisedBy: null, showPlatformExperience: false,
  selfReportedYears: null, feeRangeText: null, contactEmailPublic: null, socialLinks: [], completenessScore: 60, publishedAt: null, taxonomy: [], timeline: [],
};
const get = vi.fn(async (url: string): Promise<unknown> => {
  if (url === '/v1/practitioner-profile/me') return PROFILE;
  if (url === '/v1/practitioner-profile/me/checklist') return checklist;
  if (url.startsWith('/v1/practitioner-profile/me/booking')) return booking;
  if (url === '/v1/tenant/entitlements') return { tier: 'STARTER', tierName: 'Starter', entitlements: { desk } };
  if (url === '/v1/me/profile-entitlements') return { downloadablePdf: true, introVideo: true, customBrandColor: true };
  return [];
});
const put = vi.fn(async (url: string, body: { mode?: string }) => {
  calls.push(`PUT ${url} ${body.mode ?? ''}`.trim());
  if (refuseBooking) throw new Error('Could not save how clients book.');
  booking = { ...booking, mode: body.mode };
  return booking;
});
const post = vi.fn(async (url: string) => {
  calls.push(`POST ${url}`);
  if (refusePublish) throw new Error('Could not publish.');
  return { profile: { ...PROFILE, status: 'PUBLISHED' }, warnings: { unchangedTemplateText: [] } };
});
vi.mock('../../../../utils/apiClient', async (importOriginal) => {
  const real = await importOriginal<typeof import('../../../../utils/apiClient')>();
  return { ...real, api: { ...real.api, get: (u: string) => get(u), put: (u: string, b: any) => put(u, b), post: (u: string) => post(u), patch: vi.fn() } };
});
const { PublicProfileEditor } = await import('../PublicProfileEditor');

const PUT_DESK = 'PUT /v1/practitioner-profile/me/booking DESK';
const PUBLISH = 'POST /v1/practitioner-profile/me/publish';
const publishButton = async () => {
  const button = (await screen.findByRole('button', { name: 'Publish' })) as HTMLButtonElement;
  await waitFor(() => expect(button.disabled).toBe(false));
  return button;
};
const offer = () => screen.queryByRole('group', { name: 'How should clients book you?' });

beforeEach(() => {
  calls.length = 0;
  desk = true;
  refuseBooking = false;
  refusePublish = false;
  booking = { mode: 'NONE', externalBookingUrl: null, deskReady: true, deskMissing: [], deskSlug: 'ada', deskBookingUrl: null, practice: { profileId: '10', name: 'Ada', role: 'OWNER' }, practices: [{ profileId: '10', name: 'Ada', role: 'OWNER' }], canRenameSlug: true };
  checklist = { score: 60, sections: [], next: null, canPublish: true, blockers: [], tips: [], unchangedTemplateText: [], becomesFrontPageOf: null };
});
afterEach(cleanup);

describe('publishing a draft and how clients book', () => {
  it('publishes with a Book button by default', async () => {
    renderWithApp(<PublicProfileEditor />);
    await waitFor(() => expect(offer()).toBeTruthy());
    fireEvent.click(await publishButton());
    await waitFor(() => expect(calls).toEqual([PUT_DESK, PUBLISH]));
  });

  it('publishes as contact only when that is chosen', async () => {
    renderWithApp(<PublicProfileEditor />);
    await waitFor(() => expect(offer()).toBeTruthy());
    fireEvent.click(offer()!.querySelector('input[value="NONE"]')!);
    fireEvent.click(await publishButton());
    await waitFor(() => expect(calls).toEqual([PUBLISH]));
  });

  it('respects "Contact only" saved further up the page', async () => {
    renderWithApp(<PublicProfileEditor />);
    await waitFor(() => expect(offer()).toBeTruthy());
    // Their own link first, then back to contact only: both saved in "How clients book you".
    const section = screen.getByRole('group', { name: 'How clients book you' });
    fireEvent.click(section.querySelector('input[value="DESK"]')!);
    fireEvent.click(screen.getByRole('button', { name: 'Save booking choice' }));
    await waitFor(() => expect(offer()).toBeNull());
    fireEvent.click(section.querySelector('input[value="NONE"]')!);
    fireEvent.click(screen.getByRole('button', { name: 'Save booking choice' }));
    await waitFor(() => expect(offer()).toBeTruthy());
    calls.length = 0;
    fireEvent.click(await publishButton());
    await waitFor(() => expect(calls).toEqual([PUBLISH]));
  });

  it('does not offer booking without a Desk plan, and still publishes', async () => {
    desk = false;
    renderWithApp(<PublicProfileEditor />);
    fireEvent.click(await publishButton());
    await waitFor(() => expect(calls).toEqual([PUBLISH]));
    expect(offer()).toBeNull();
  });

  it('does not offer booking until there is a service and open times', async () => {
    booking = { ...booking, deskReady: false, deskMissing: ['availability'] };
    renderWithApp(<PublicProfileEditor />);
    fireEvent.click(await publishButton());
    await waitFor(() => expect(calls).toEqual([PUBLISH]));
    expect(offer()).toBeNull();
  });

  it('does not publish when the booking choice cannot be saved', async () => {
    refuseBooking = true;
    renderWithApp(<PublicProfileEditor />);
    await waitFor(() => expect(offer()).toBeTruthy());
    fireEvent.click(await publishButton());
    expect(await screen.findByText('Could not save how clients book.')).toBeTruthy();
    expect(calls).toEqual([PUT_DESK]);
    expect((await publishButton()).disabled).toBe(false);
  });

  it('undoes the Book button when contact only is chosen after a failed publish', async () => {
    refusePublish = true;
    renderWithApp(<PublicProfileEditor />);
    await waitFor(() => expect(offer()).toBeTruthy());
    fireEvent.click(await publishButton());
    expect(await screen.findByText('Could not publish.')).toBeTruthy();
    refusePublish = false;
    calls.length = 0;
    fireEvent.click(offer()!.querySelector('input[value="NONE"]')!);
    fireEvent.click(await publishButton());
    await waitFor(() => expect(calls).toEqual(['PUT /v1/practitioner-profile/me/booking NONE', PUBLISH]));
  });

  it('says when the profile will take over the practice address', async () => {
    checklist = { ...checklist, becomesFrontPageOf: 'ada' };
    renderWithApp(<PublicProfileEditor />);
    expect(await screen.findByText('This will also become the front page of ada.therapysts.app.')).toBeTruthy();
  });
});
