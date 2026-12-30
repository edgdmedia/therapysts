import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import React from 'react';
import { cleanup, fireEvent, renderWithApp, screen, waitFor, within } from '../../test/renderWithApp';

/* Setup asks a therapist to publish their page. The real wizard; only the network is stubbed. */
const calls: { method: string; url: string; body?: any }[] = [];
const sent = (method: string, url: string) => calls.filter((c) => c.method === method && c.url === `/v1/practitioner-profile/${url}`);
const term = (id: string, kind: string, label: string) => ({ id, kind, key: label.toLowerCase(), label });
const ANXIETY = term('1', 'SPECIALTY', 'Anxiety');
const GRIEF = term('2', 'SPECIALTY', 'Grief');
const ENGLISH = term('3', 'LANGUAGE', 'English');
const BIO = 'I help adults find their footing again. '.repeat(5).trim();
const DRAFT = {
  id: '9', handle: 'ada-obi', status: 'DRAFT', kind: 'COUNSELLOR', themeKey: 'calm', layoutKey: 'classic', brandColor: null, displayName: 'Ada Obi',
  headline: null, about: null, supervisedBy: null, countryCode: 'NG', publishedAt: null, taxonomy: [] as unknown[], timeline: [],
};
const MESSAGES: Record<string, string> = {
  headline: 'Add a one-line headline', about: 'Write at least 150 characters about yourself',
  specialties: 'Choose at least one specialty', languages: 'Choose at least one language',
};
let own: any;
let blockers: string[];
let solo: boolean;
let refusePublish: boolean;

const get = vi.fn(async (url: string): Promise<unknown> => {
  if (url === '/v1/practitioner-profile/me') return own;
  if (url === '/v1/practitioner-profile/me/checklist') {
    return { blockers: blockers.map((key) => ({ key, message: MESSAGES[key] })), canPublish: !blockers.length, becomesFrontPageOf: 'ada', sections: [], tips: [], unchangedTemplateText: [] };
  }
  if (url.startsWith('/v1/practitioner-profile/me/booking')) return { mode: 'NONE', deskReady: true, deskMissing: [] };
  if (url === '/v1/practitioner-profile/taxonomy') return [ANXIETY, GRIEF, ENGLISH];
  if (url === '/v1/tenant/entitlements') return { tier: 'STARTER', tierName: 'Starter', entitlements: { desk: true } };
  if (url === '/v1/tenant/brand') {
    const live = own?.status === 'PUBLISHED';
    return { slug: 'ada', welcomeMessage: BIO, solo, onePage: live, share: live ? { kind: 'PROFILE', handle: own.handle } : { kind: 'PRACTICE' } };
  }
  if (url.startsWith('/v1/tenant/check-slug')) return { available: true };
  return {};
});
const write = (method: string) =>
  vi.fn(async (url: string, body: any): Promise<unknown> => {
    calls.push({ method, url, body });
    if (url === '/v1/practitioner-profile/me') own = { ...own, ...body };
    if (url === '/v1/practitioner-profile/me/publish') {
      if (refusePublish) throw new Error('Your profile is not ready to publish');
      own = { ...own, status: 'PUBLISHED' };
      return { profile: own, warnings: { unchangedTemplateText: [] } };
    }
    return own;
  });
const [post, patch, put] = [write('POST'), write('PATCH'), write('PUT')];
vi.mock('../../utils/apiClient', async (importOriginal) => {
  const real = await importOriginal<typeof import('../../utils/apiClient')>();
  return { ...real, api: { ...real.api, get: (u: string) => get(u), post: (u: string, b: any) => post(u, b), patch: (u: string, b: any) => patch(u, b), put: (u: string, b: any) => put(u, b) } };
});
vi.mock('../../context/AuthContext', async (importOriginal) => {
  const real = await importOriginal<typeof import('../../context/AuthContext')>();
  const auth = { profile: { id: '1', type: 'therapist', role: 'OWNER', status: 'active', tenantId: '27', tenantSlug: 'ada', practiceName: 'Ada', email: 'a@ada.test' }, isLoading: false, logout: vi.fn(), refreshProfile: vi.fn() };
  return { ...real, useAuth: () => auth, useOptionalAuth: () => auth };
});
const { practiceBookingUrl } = await import('../../utils/apiClient');
const { OnboardingWizardPage } = await import('../practice/OnboardingWizardPage');

// Details, brand, availability, payout, then "Your page" (4) and the last step.
function openAt(stepIndex: number) {
  localStorage.setItem('unclutter_onboarding_v1:27', JSON.stringify({ stepIndex }));
  return renderWithApp(<OnboardingWizardPage />, { route: '/onboarding' });
}
const openStep = async () => {
  openAt(4);
  await screen.findByRole('button', { name: 'Publish my page' });
};
const about = () => screen.queryByLabelText('About you') as HTMLTextAreaElement | null;
const publish = () => fireEvent.click(screen.getByRole('button', { name: 'Publish my page' }));
const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const choose = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

beforeEach(() => {
  calls.length = 0;
  own = { ...DRAFT };
  blockers = ['headline', 'about', 'specialties', 'languages'];
  solo = true;
  refusePublish = false;
  localStorage.clear();
  sessionStorage.clear();
  vi.clearAllMocks();
});
afterEach(cleanup);

describe('Your page, in setup', () => {
  it('comes just before the last step for a therapist with a draft', async () => {
    openAt(3);
    fireEvent.click(await screen.findByRole('button', { name: /Continue/ }));
    expect(await screen.findByRole('button', { name: 'Publish my page' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Continue/ })).toBeNull();
    choose('Not now');
    expect(await screen.findByText('Your practice is live.')).toBeTruthy();
  });

  it.each([['the profile is already published', { ...DRAFT, status: 'PUBLISHED' }], ['there is no profile', null]])('is left out when %s', async (_why, profile) => {
    own = profile;
    openAt(3);
    fireEvent.click(await screen.findByRole('button', { name: /Continue/ }));
    expect(await screen.findByRole('button', { name: /Go to therapist dashboard/ })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Publish my page' })).toBeNull();
  });

  it('fills About from the welcome bio', async () => {
    await openStep();
    await waitFor(() => expect(about()?.value).toBe(BIO));
  });

  it("does not use a clinic's welcome message as the therapist's own bio", async () => {
    solo = false;
    await openStep();
    expect(about()?.value).toBe('');
  });

  it('asks only for what is missing, plus profession', async () => {
    blockers = ['headline', 'languages'];
    await openStep();
    expect(screen.getByLabelText('Headline')).toBeTruthy();
    expect(screen.getByLabelText('Practitioner type')).toBeTruthy();
    expect(screen.getByRole('group', { name: 'language choices' })).toBeTruthy();
    expect(about()).toBeNull();
    expect(screen.queryByRole('group', { name: 'specialty choices' })).toBeNull();
  });

  it('keeps specialties already on the profile', async () => {
    own = { ...DRAFT, taxonomy: [{ termId: '2', isPrimary: true, term: GRIEF }] };
    blockers = ['languages'];
    await openStep();
    choose('English');
    publish();
    await waitFor(() => expect(sent('PUT', 'me/taxonomy')).toHaveLength(1));
    expect(sent('PUT', 'me/taxonomy')[0].body).toEqual({ terms: [{ termId: '2', isPrimary: true }, { termId: '3', isPrimary: false }] });
  });

  it('publishes, then shows the profile link on the last step', async () => {
    await openStep();
    await waitFor(() => expect(about()?.value).toBe(BIO));
    type('Headline', 'Calm support for hard seasons');
    type('Practitioner type', 'PSYCHOLOGIST');
    choose('Anxiety');
    choose('English');
    publish();
    expect(await screen.findByText('Your page is live.')).toBeTruthy();
    expect(screen.getByText('https://therapysts.com/ada-obi')).toBeTruthy();
    expect(sent('PATCH', 'me')[0].body).toMatchObject({ kind: 'PSYCHOLOGIST', headline: 'Calm support for hard seasons', about: BIO });
    expect(sent('PUT', 'me/booking')[0].body).toEqual({ mode: 'DESK' });
    expect(sent('POST', 'me/publish')).toHaveLength(1);
  });

  it('Not now keeps what was typed and publishes nothing', async () => {
    await openStep();
    type('Headline', 'Calm support');
    choose('Not now');
    expect(await screen.findByText('Your practice is live.')).toBeTruthy();
    expect(screen.getByText(practiceBookingUrl('ada'))).toBeTruthy();
    expect(sent('PATCH', 'me')[0].body).toMatchObject({ headline: 'Calm support' });
    expect(sent('POST', 'me/publish')).toHaveLength(0);
    expect(sent('PUT', 'me/booking')).toHaveLength(0);
  });

  it('Back keeps what was typed too', async () => {
    await openStep();
    type('Headline', 'Calm support');
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    fireEvent.click(await screen.findByRole('button', { name: /Continue/ }));
    expect(((await screen.findByLabelText('Headline')) as HTMLInputElement).value).toBe('Calm support');
  });

  it('shows what is still missing when publishing is refused', async () => {
    refusePublish = true;
    blockers = ['headline', 'specialties'];
    await openStep();
    publish();
    const alert = await screen.findByRole('alert');
    expect(within(alert).getByText(MESSAGES.headline)).toBeTruthy();
    expect(within(alert).getByText(MESSAGES.specialties)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Publish my page' })).toBeTruthy();
  });
});
