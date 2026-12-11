import { afterEach, describe, expect, it } from 'vitest';
import React from 'react';
import { cleanup, renderWithApp, screen, within } from '../../../test/renderWithApp';
import { PublicProfilePreview, type PublicProfilePreviewProps } from '../PublicProfilePreview';

/*
 * The practice homepage templates: every practice (solo or clinic) picks one in
 * Settings, and each shows the same facts arranged differently. Classic is
 * today's page and the default. Only the network is faked elsewhere; these
 * render the real components with props.
 */

const tenant = {
  id: '1',
  name: 'Calm Clinic',
  slug: 'calm',
  primaryColor: '#0F3A53',
  welcomeTitle: 'A calm place to talk',
  welcomeMessage: 'We help people find steadier ground.',
  tagline: 'Therapy that fits your week.',
  category: 'Therapy practice',
  city: 'Lagos',
  address: '12 Awolowo Road',
  publicEmail: 'hello@calm.example',
  publicPhone: '+234 800 000 0000',
  locations: [{ name: 'Lekki Clinic', city: 'Lagos' }],
  formats: ['ONLINE', 'IN_PERSON'] as Array<'ONLINE' | 'IN_PERSON'>,
  currency: 'NGN',
};

const therapist = {
  profileId: '70',
  firstName: 'Adaeze',
  lastName: 'Nwosu',
  avatarUrl: null,
  specialty: 'Clinical psychologist',
  credentials: 'MSc Clinical Psychology',
  yearsExperience: 8,
  welcomeMessage: 'I work with children and their families.',
  tagline: 'Steady, practical therapy.',
  modalities: ['Anxiety'],
  languages: ['English'],
};

const team = [
  { profileId: '70', firstName: 'Adaeze', lastName: 'Nwosu', publicUsername: 'adaeze', profileHandle: 'adaeze-nwosu', credentials: 'Clinical psychologist', specialties: ['Anxiety'] },
  { profileId: '80', firstName: 'Tobi', lastName: 'Bankole', publicUsername: 'tobi', profileHandle: null, credentials: 'Counsellor' },
];

const services = [
  { id: '3', title: 'Individual therapy', durationMinutes: 50, priceKobo: '3500000', therapistIds: null },
];

const slots = [
  { id: 's1', startsAt: '2026-12-14T09:00:00Z', endsAt: '2026-12-14T10:00:00Z', providerProfileId: '70' },
  { id: 's2', startsAt: '2026-12-15T11:00:00Z', endsAt: '2026-12-15T12:00:00Z', providerProfileId: '80' },
];

function renderHome(over: Partial<PublicProfilePreviewProps> = {}) {
  return renderWithApp(
    <PublicProfilePreview
      tenant={{ ...tenant, homeLayoutKey: 'classic' }}
      therapist={therapist}
      slots={slots}
      reviews={{ averageRating: null, count: 0, reviews: [] }}
      hasAbout
      interactive
      team={team}
      services={services}
      {...over}
    />,
  );
}

afterEach(cleanup);

describe('the practice homepage templates', () => {
  it('Classic is today’s page: the portrait hero, About and the Book Now band', () => {
    renderHome({ tenant: { ...tenant, homeLayoutKey: 'classic' } });
    expect(screen.getByRole('heading', { level: 1, name: 'Calm Clinic' })).toBeTruthy();
    expect(screen.getByText('About the Practice')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Book Consultation' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Book Now' })).toBeTruthy();
  });

  it('Welcome leads with a centred invitation, then sessions and the therapists', () => {
    renderHome({ tenant: { ...tenant, homeLayoutKey: 'welcome' } });
    expect(screen.getByRole('heading', { level: 1, name: 'A calm place to talk' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Sessions and fees' })).toBeTruthy();
    expect(screen.getByText('Individual therapy')).toBeTruthy();
    expect(screen.getByText('₦35,000')).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Meet the therapists' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Ready when you are' })).toBeTruthy();
  });

  it('Team first lists who can be booked, with each therapist’s next open time', () => {
    renderHome({ tenant: { ...tenant, homeLayoutKey: 'team' } });
    expect(screen.getByRole('heading', { name: 'Find the right person for you' })).toBeTruthy();
    const ada = screen.getByRole('link', { name: 'Book with Adaeze' });
    expect(ada.getAttribute('href')).toBe('/book?therapist=adaeze');
    // The slot carries its therapist, so each row can say when they are next free.
    expect(screen.getAllByText(/Next available: .* at /)).toHaveLength(2);
    // A profile link stays inside the practice's own site, keyed by the public
    // username, and falls back to the handle when there is no username.
    expect(screen.getAllByRole('link', { name: 'Profile' }).map((a) => a.getAttribute('href'))).toEqual([
      '/team/adaeze',
      '/team/tobi',
    ]);
  });

  it('Menu is a coloured header and a plain list of sessions and fees', () => {
    renderHome({ tenant: { ...tenant, homeLayoutKey: 'menu' } });
    expect(screen.getByRole('heading', { level: 1, name: 'Calm Clinic' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Sessions and fees' })).toBeTruthy();
    expect(screen.getByText('₦35,000')).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Where and when' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'About' })).toBeTruthy();
  });

  it('Story leads with the practice’s own words and the people behind it', () => {
    renderHome({ tenant: { ...tenant, homeLayoutKey: 'story' } });
    expect(screen.getByRole('heading', { level: 1, name: 'A calm place to talk' })).toBeTruthy();
    expect(screen.getByText('“We help people find steadier ground.”')).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'The people behind the practice' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Visit us' })).toBeTruthy();
  });

  it('falls back to Classic when the practice has no template stored', () => {
    renderHome({ tenant: { ...tenant, homeLayoutKey: null } });
    expect(screen.getByText('About the Practice')).toBeTruthy();
  });

  it('shows no reviews on any template while the practice has none', () => {
    for (const key of ['classic', 'welcome', 'team', 'menu', 'story']) {
      renderHome({ tenant: { ...tenant, homeLayoutKey: key } });
      expect(screen.queryByRole('region', { name: 'Client reviews' })).toBeNull();
      cleanup();
    }
  });

  it('shows the published reviews on a template once the practice has them', () => {
    renderHome({
      tenant: { ...tenant, homeLayoutKey: 'welcome' },
      reviews: {
        averageRating: 5,
        count: 1,
        reviews: [{ id: 'r1', rating: 5, testimonial: 'Kind and clear.', displayName: 'Ada' }],
      },
    });
    const reviews = screen.getByRole('region', { name: 'Client reviews' });
    expect(within(reviews).getByText('“Kind and clear.”')).toBeTruthy();
    expect(within(reviews).getByText(/5\.0 \(1 client review\)/)).toBeTruthy();
  });

  it('keeps the preview non-interactive: no booking link is live until the page is real', () => {
    renderHome({ tenant: { ...tenant, homeLayoutKey: 'welcome' }, interactive: false });
    expect(screen.queryByRole('link', { name: 'Book a session' })).toBeNull();
    const buttons = screen.getAllByRole('button', { name: 'Book a session' });
    expect(buttons.length).toBeGreaterThan(0);
    expect(buttons.every((b) => b.hasAttribute('disabled'))).toBe(true);
  });
});
