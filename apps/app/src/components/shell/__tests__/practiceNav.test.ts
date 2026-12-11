import { describe, expect, it } from 'vitest';
import { activeNavKey, bottomNavFor, practiceSections, profileFirstHidden, settingsTabsFor } from '../practiceNav';
import { summary } from '../../../test/entitlementSummary';

const CLINIC = summary({ customDomain: true, bankTransferPayments: true, googleCalendarSync: true, staffInviteRoles: ['ADMIN', 'RECEPTIONIST', 'THERAPIST'] });
const hrefsOf = (s: ReturnType<typeof practiceSections>) => s.flatMap((x) => x.groups.flatMap((g) => g.items.map((i) => i.href)));

describe('practiceSections (GEN-03)', () => {
  it('gives owners the regrouped menu: Main, Forms & assessments, Reports, Settings (with My profile)', () => {
    const sections = practiceSections({ role: 'OWNER' }, CLINIC);
    expect(sections.map((s) => s.key)).toEqual(['main', 'forms', 'insights', 'settings']);
    const hrefs = hrefsOf(sections);
    expect(hrefs).toEqual([
      '/dashboard',
      '/dashboard/schedule',
      '/dashboard/sessions',
      '/dashboard/clients',
      '/dashboard/submissions',
      '/dashboard/assessments',
      '/dashboard/analytics',
      ...settingsTabsFor({ role: 'OWNER' }).map((t) => t.href),
    ]);
  });

  it('Settings opens in the menu: each settings page, grouped as on the Settings page', () => {
    const settings = practiceSections({ role: 'OWNER' }, CLINIC).find((s) => s.key === 'settings')!;
    expect(settings.label).toBe('Settings');
    expect(settings.collapsible).toBe(true);
    expect(settings.groups.map((g) => g.label)).toEqual(['You', 'Practice', 'Booking page', 'Money']);
    const hrefs = hrefsOf(practiceSections({ role: 'OWNER' }, CLINIC));
    expect(hrefs).not.toContain('/dashboard/hours');
    expect(hrefs).not.toContain('/dashboard/notifications');
    expect(hrefs.filter((h) => h === '/dashboard/profile')).toHaveLength(1); // My profile lives in Settings, under You
    expect(settings.groups[0].items.map((i) => i.href)).toContain('/dashboard/profile');
  });

  it('renames Analytics to Reports and keeps the tour ids that still have a home', () => {
    const items = practiceSections({ role: 'OWNER' }, CLINIC).flatMap((s) => s.groups.flatMap((g) => g.items));
    expect(items.find((i) => i.href === '/dashboard/analytics')?.label).toBe('Reports');
    for (const tour of ['nav-sessions', 'nav-clients', 'nav-settings']) {
      expect(items.some((i) => i.tourId === tour)).toBe(true);
    }
  });

  it('receptionists keep the same menu shape, with only their own settings', () => {
    const sections = practiceSections({ role: 'RECEPTIONIST', type: 'receptionist' }, CLINIC);
    expect(hrefsOf(sections)).not.toContain('/dashboard/hours');
    expect(hrefsOf(sections.filter((s) => s.key === 'settings'))).toEqual(['/dashboard/profile', '/dashboard/settings/account', '/dashboard/settings/availability']);
  });

  it('tags nothing the API does not gate: Forms is on every plan; settings tag what the plan lacks', () => {
    const sections = practiceSections({ role: 'OWNER' }, summary());
    const items = sections.filter((s) => s.key !== 'settings').flatMap((s) => s.groups.flatMap((g) => g.items));
    expect(items.every((i) => !i.badge)).toBe(true);
    const team = sections.find((s) => s.key === 'settings')!.groups.flatMap((g) => g.items).find((i) => i.href === '/dashboard/settings/team');
    expect(team?.badge).toBeTruthy();
  });
});

describe('settingsTabsFor (GEN-04)', () => {
  it('shows owners every tab, grouped in rail order', () => {
    const tabs = settingsTabsFor({ role: 'OWNER' });
    expect(tabs.map((t) => t.group)).toEqual(['You', 'You', 'You', 'Practice', 'Practice', 'Practice', 'Practice', 'Practice', 'Practice', 'Booking page', 'Booking page', 'Booking page', 'Booking page', 'Money', 'Money']);
    expect(tabs.map((t) => t.href)).toEqual([
      '/dashboard/profile',
      '/dashboard/settings/account',
      '/dashboard/settings/notifications',
      '/dashboard/settings/profile',
      '/dashboard/settings/locations',
      '/dashboard/settings/team',
      '/dashboard/settings/services',
      '/dashboard/settings/availability',
      '/dashboard/settings/discounts',
      '/dashboard/settings/brand',
      '/dashboard/settings/domain',
      '/dashboard/settings/sending-domain',
      '/dashboard/settings/forms',
      '/dashboard/settings/payouts',
      '/dashboard/settings/subscription',
    ]);
  });

  it('receptionists and therapists only get their own availability and account', () => {
    for (const role of ['RECEPTIONIST', 'THERAPIST']) {
      const tabs = settingsTabsFor({ role: role as never, type: role.toLowerCase() });
      // Receptionists/therapists see: You group (My profile external, Account & preferences), Practice group (Availability)
      // Notifications is owner-only
      // Internal tabs only: Account & preferences, Availability
      expect(tabs.filter((t) => t.href.startsWith('/dashboard/settings/')).map((t) => t.href)).toEqual([
        '/dashboard/settings/account',
        '/dashboard/settings/availability',
      ]);
    }
  });

  it('tags tabs the plan does not include, with the plan that does', () => {
    const tabs = settingsTabsFor({ role: 'OWNER' }, summary());
    expect(tabs.find((t) => t.href.endsWith('/team'))?.badgeTier).toBe('Pro');
    expect(tabs.find((t) => t.href.endsWith('/domain'))?.badgeTier).toBe('Pro');
    expect(tabs.find((t) => t.href.endsWith('/brand'))?.badgeTier).toBeUndefined();
    expect(tabs.find((t) => t.href.endsWith('/profile'))?.badgeTier).toBeUndefined();
    const clinic = settingsTabsFor({ role: 'OWNER' }, CLINIC);
    expect(clinic.every((t) => !t.badgeTier)).toBe(true);
  });
});

describe('activeNavKey', () => {
  const hrefs = ['/dashboard', '/dashboard/clients', '/dashboard/settings', '/dashboard/settings/payouts'];
  it('matches Overview only on its own path', () => {
    expect(activeNavKey('/dashboard', hrefs)).toBe('/dashboard');
    expect(activeNavKey('/', hrefs)).toBe('/dashboard');
    expect(activeNavKey('/dashboard/unknown', hrefs)).toBeUndefined();
  });
  it('highlights the parent of a nested page', () => {
    expect(activeNavKey('/dashboard/clients/53', hrefs)).toBe('/dashboard/clients');
    expect(activeNavKey('/dashboard/settings/brand', hrefs)).toBe('/dashboard/settings');
    expect(activeNavKey('/dashboard/settings/payouts', hrefs)).toBe('/dashboard/settings/payouts');
  });
  it('does not confuse a shared prefix', () => {
    expect(activeNavKey('/dashboard/clientsarchive', hrefs)).toBeUndefined();
  });
});

describe('profile-first practices (§6.8)', () => {
  const owner = { role: 'OWNER', type: 'therapist', onboardingIntent: 'PROFILE' };
  const hrefs = (sections: ReturnType<typeof practiceSections>) => sections.flatMap((s) => s.groups.flatMap((g) => g.items.map((i) => i.href)));

  it('show only the profile, Take bookings, Account, Notifications and Subscription; the practice stays hidden', () => {
    const sections = practiceSections(owner, null);
    expect(hrefs(sections)).toEqual(['/dashboard/profile', '/dashboard/take-bookings', '/dashboard/settings/account', '/dashboard/settings/notifications', '/dashboard/settings/subscription']);
    expect(bottomNavFor(owner).map((i) => i.href)).toEqual(['/dashboard/profile', '/dashboard/take-bookings', '/dashboard/settings/account']);
    expect(profileFirstHidden('/dashboard/clients')).toBe(true);
    expect(profileFirstHidden('/dashboard/settings/availability')).toBe(true);
    expect(profileFirstHidden('/dashboard/settings/subscription/plans')).toBe(false);
    expect(profileFirstHidden('/dashboard')).toBe(false);
  });

  it('reach Settings and What’s new from the account menu', () => {
    expect(profileFirstHidden('/dashboard/settings')).toBe(false);
    expect(profileFirstHidden('/dashboard/whats-new')).toBe(false);
    expect(profileFirstHidden('/dashboard/settings/notifications')).toBe(false);
    // The Settings page's rail: no practice tabs, so it opens on Account.
    expect(settingsTabsFor(owner).map((t) => t.href)).toEqual([
      '/dashboard/profile',
      '/dashboard/settings/account',
      '/dashboard/settings/notifications',
      '/dashboard/settings/subscription',
    ]);
  });

  it('go back to the full practice menu once booking is switched on', () => {
    const practice = { ...owner, onboardingIntent: 'PRACTICE' };
    expect(practiceSections(practice, null).find((s) => s.key === 'booking')).toBeUndefined();
    expect(practiceSections(practice, null)[0].groups[0].items[0].href).toBe('/dashboard');
    expect(bottomNavFor(practice)[0].href).toBe('/dashboard');
  });
});
