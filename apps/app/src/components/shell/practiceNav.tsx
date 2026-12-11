import {
  BarChart3, Bell, Calendar, CalendarClock, ClipboardCheck, ClipboardList, CreditCard, FileText, Globe,
  Home, IdCard, LayoutDashboard, Mail, MapPin, Palette, Settings, UserCog, Users, type LucideIcon,
} from 'lucide-react';
import type { SidebarSection } from '@therapysts/ui';
import {includesFeature, TIER_NAMES, type EntitlementSummary, type GatedFeature} from '@therapysts/shared';

export interface NavProfile {
  role?: string | null;
  type?: string | null;
  /** §6.8: PROFILE-first practices lead with the profile; practice features wait under "Set up booking". */
  onboardingIntent?: string | null;
}

/** Whether this practice signed up for a profile first and hasn't switched on booking yet (§6.8). */
export function isProfileFirst(profile: NavProfile | null | undefined): boolean {
  return profile?.onboardingIntent === 'PROFILE';
}

interface NavEntry {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Element id for the guided tour. */
  tourId?: string;
  /** A feature the plan gates; tagged with the plan that includes it when the practice's plan doesn't. */
  requires?: GatedFeature;
  clinicalOnly?: boolean;
  ownerOnly?: boolean;
}

// GEN-03: the menu in the order the founder signed off — a few meaningful
// groups instead of a wall of links. Hours log left for the avatar menu and
// Notifications for the header bell: the sidebar says where the work is,
// not where every page is.
const MAIN: NavEntry[] = [
  { href: '/dashboard', label: 'Today', icon: LayoutDashboard },
  // My profile lives in Settings, under You: the practice's day comes first.
  { href: '/dashboard/schedule', label: 'Schedule', icon: Calendar },
  { href: '/dashboard/sessions', label: 'Sessions', icon: ClipboardList, tourId: 'nav-sessions' },
  { href: '/dashboard/clients', label: 'Clients', icon: Users, tourId: 'nav-clients' },
];

const FORMS: NavEntry[] = [
  { href: '/dashboard/submissions', label: 'Submissions', icon: ClipboardCheck },
  { href: '/dashboard/assessments', label: 'Assessments', icon: ClipboardList },
];

// Settings is now a single entry; the page itself is the tab hub.
const SETTINGS: NavEntry[] = [
  { href: '/dashboard/settings', label: 'Settings', icon: Settings, tourId: 'nav-settings' },
];

const INSIGHTS: NavEntry[] = [
  { href: '/dashboard/analytics', label: 'Reports', icon: BarChart3 },
];

/**
 * GEN-04: everything that used to be a dozen sidebar links is one page with
 * grouped tabs. The hub renders this list; routes stay flat and deep-linkable,
 * and each tab's old URL still works (the path IS the old path).
 */
export interface SettingsTab {
  href: string;
  label: string;
  icon: LucideIcon;
  group: string;
  /** The plan that includes this tab, when the practice's plan doesn't — shown as a tag. */
  badgeTier?: string;
}

interface TabDefinition extends Omit<SettingsTab, 'badgeTier'> {
  requires?: GatedFeature;
  ownerOnly?: boolean;
}

const SETTINGS_TABS: TabDefinition[] = [
  // You
  { href: '/dashboard/profile', label: 'My profile', icon: IdCard, group: 'You', ownerOnly: false },
  { href: '/dashboard/settings/account', label: 'Account & preferences', icon: UserCog, group: 'You', ownerOnly: false },
  { href: '/dashboard/settings/notifications', label: 'Notifications', icon: Bell, group: 'You', ownerOnly: true },

  // Practice
  { href: '/dashboard/settings/profile', label: 'Practice profile', icon: IdCard, group: 'Practice', ownerOnly: true },
  { href: '/dashboard/settings/locations', label: 'Locations', icon: MapPin, group: 'Practice', ownerOnly: true },
  { href: '/dashboard/settings/team', label: 'Team', icon: Users, group: 'Practice', requires: 'staff', ownerOnly: true },
  { href: '/dashboard/settings/services', label: 'Services', icon: Settings, group: 'Practice', ownerOnly: true },
  { href: '/dashboard/settings/availability', label: 'Availability', icon: CalendarClock, group: 'Practice' },
  { href: '/dashboard/settings/discounts', label: 'Discounts', icon: BarChart3, group: 'Practice', ownerOnly: true },

  // Booking page
  { href: '/dashboard/settings/brand', label: 'Brand & booking page', icon: Palette, group: 'Booking page', ownerOnly: true },
  { href: '/dashboard/settings/domain', label: 'Custom domain', icon: Globe, group: 'Booking page', requires: 'customDomain', ownerOnly: true },
  { href: '/dashboard/settings/sending-domain', label: 'Sending mail', icon: Mail, group: 'Booking page', ownerOnly: true },
  { href: '/dashboard/settings/forms', label: 'Forms', icon: FileText, group: 'Booking page', ownerOnly: true },

  // Money
  { href: '/dashboard/settings/payouts', label: 'Payouts', icon: CreditCard, group: 'Money', ownerOnly: true },
  { href: '/dashboard/settings/subscription', label: 'Subscription', icon: CreditCard, group: 'Money', ownerOnly: true },
];

/** The phone's bottom bar; everything else is under "More". */
export const PRACTICE_BOTTOM_NAV: { href: string; label: string; icon: LucideIcon; tourId?: string }[] = [
  { href: '/dashboard', label: 'Today', icon: Home },
  { href: '/dashboard/schedule', label: 'Schedule', icon: Calendar },
  { href: '/dashboard/sessions', label: 'Sessions', icon: ClipboardList, tourId: 'nav-sessions' },
  { href: '/dashboard/clients', label: 'Clients', icon: Users, tourId: 'nav-clients' },
];

/**
 * The plan to tag a gated entry with, or undefined when the practice's plan
 * includes it (or its plan isn't known yet). Read from the entitlements
 * response, never from plan names (spec §5.1).
 */
export function missingPlanFor(requires: GatedFeature | undefined, plan: EntitlementSummary | null | undefined): string | undefined {
  if (!requires || !plan || includesFeature(plan, requires)) return undefined;
  return TIER_NAMES[plan.requiredTiers[requires]];
}

const isRole = (p: NavProfile | null | undefined, role: string) =>
  [p?.role, p?.type].some((r) => String(r ?? '').toUpperCase() === role);

const isOwnerOrAdmin = (p: NavProfile | null | undefined) => isRole(p, 'OWNER') || isRole(p, 'ADMIN');

/**
 * The tabs this person sees. Staff manage their own availability and
 * preferences; the practice itself is the owner's to configure. Plan gating
 * stays visible (a tag, not a removal) so owners can see what they're on.
 */
export function settingsTabsFor(profile: NavProfile | null | undefined, plan?: EntitlementSummary | null): SettingsTab[] {
  return SETTINGS_TABS
    .filter((t) => !t.ownerOnly || isOwnerOrAdmin(profile))
    // §6.8: a profile-first account has no practice to configure yet.
    .filter((t) => !isProfileFirst(profile) || t.href === '/dashboard/profile' || PROFILE_FIRST_SETTINGS.includes(t.href))
    .map(({ ownerOnly, requires, ...tab }) => ({
      ...tab,
      badgeTier: missingPlanFor(requires, plan),
    }));
}

function PlanTag({ tier }: { tier: string }) {
  return (
    <span
      title={`Part of the ${tier} plan`}
      className="h-[16px] px-1.5 rounded-[4px] text-[8.5px] font-extrabold flex items-center justify-center uppercase tracking-wider bg-[var(--desk-sidebar-hover)] text-[var(--desk-text-subtle)] border border-white/5"
    >
      {tier}
    </span>
  );
}

/**
 * Profile first (§6.8): someone who came for a profile sees only what serves
 * it. The practice (schedule, clients, forms, money) stays hidden until they
 * switch on booking from Take bookings.
 */
export const TAKE_BOOKINGS = '/dashboard/take-bookings';
const PROFILE_FIRST_SETTINGS = ['/dashboard/settings/account', '/dashboard/settings/notifications', '/dashboard/settings/subscription'];
export const PROFILE_FIRST_PAGES = ['/dashboard/profile', TAKE_BOOKINGS, '/dashboard/notifications', '/dashboard/whats-new', ...PROFILE_FIRST_SETTINGS];

/** A practice page a profile-first account doesn't have yet ('/dashboard' itself sends them to My profile). */
export function profileFirstHidden(pathname: string): boolean {
  const path = pathname.replace(/\/+$/, '') || '/';
  // '/dashboard/settings' itself opens their first settings tab (Account).
  if (path === '/dashboard' || path === '/dashboard/settings' || !path.startsWith('/dashboard')) return false;
  return !PROFILE_FIRST_PAGES.some((p) => path === p || path.startsWith(`${p}/`));
}

/** §6.8: the profile-first phone bar. */
const PROFILE_FIRST_BOTTOM_NAV: typeof PRACTICE_BOTTOM_NAV = [
  { href: '/dashboard/profile', label: 'Profile', icon: IdCard },
  { href: TAKE_BOOKINGS, label: 'Bookings', icon: Calendar },
  { href: '/dashboard/settings/account', label: 'Account', icon: UserCog },
];

/**
 * All practices (docs/plans/2026-12-03-all-practices-view.md, phase 4): only
 * the pages that add up across practices. Clients, notes, forms, money and
 * the practice's settings live inside one practice, chosen in the switcher.
 */
const ALL_PRACTICES_NAV: typeof PRACTICE_BOTTOM_NAV = [
  { href: '/dashboard', label: 'Today', icon: Home },
  { href: '/dashboard/schedule', label: 'Schedule', icon: Calendar },
  { href: '/dashboard/sessions', label: 'Sessions', icon: ClipboardList, tourId: 'nav-sessions' },
  { href: '/dashboard/notifications', label: 'Notifications', icon: Bell },
];

/** Settings that are the person's own, so they work across practices. */
const ALL_PRACTICES_SETTINGS = ['/dashboard/profile', '/dashboard/settings/availability', '/dashboard/settings/account'];

/** The phone's bottom bar for this person. */
export function bottomNavFor(profile: NavProfile | null | undefined, allPractices = false): typeof PRACTICE_BOTTOM_NAV {
  if (allPractices) return [...ALL_PRACTICES_NAV.slice(0, 3), { href: '/dashboard/settings/availability', label: 'Availability', icon: CalendarClock }];
  return isProfileFirst(profile) ? PROFILE_FIRST_BOTTOM_NAV : PRACTICE_BOTTOM_NAV;
}

/** The practice sidebar for this person: filtered by role, tagged by plan. */
export function practiceSections(profile: NavProfile | null | undefined, plan: EntitlementSummary | null | undefined, allPractices = false): SidebarSection[] {
  const receptionist = isRole(profile, 'RECEPTIONIST');
  const toItem = (e: NavEntry) => ({
    key: e.href,
    label: e.label,
    href: e.href,
    icon: <e.icon />,
    // Only for features outside the practice's plan, as an upgrade hint.
    badge: missingPlanFor(e.requires, plan) ? <PlanTag tier={missingPlanFor(e.requires, plan)!} /> : undefined,
    tourId: e.tourId,
  });
  // Settings opens in the menu: each page of it, grouped as on the Settings page.
  const settings = (only?: string[]): SidebarSection => {
    const tabs = settingsTabsFor(profile, plan).filter(
      (t) => !only || only.includes(t.href),
    );
    const groups = [...new Set(tabs.map((t) => t.group))].map((group) => ({
      key: `settings-${group}`,
      label: only ? undefined : group,
      items: tabs
        .filter((t) => t.group === group)
        .map((t) => ({
          key: t.href,
          label: t.label,
          href: t.href,
          icon: <t.icon />,
          badge: t.badgeTier ? <PlanTag tier={t.badgeTier} /> : undefined,
          // The tour's Settings step starts with Availability.
          tourId: t.href === '/dashboard/settings/availability' ? 'nav-settings' : t.href === '/dashboard/profile' ? 'nav-my-profile' : undefined,
        })),
    }));
    return { key: 'settings', label: 'Settings', icon: <Settings className="h-3.5 w-3.5" />, collapsible: true, groups };
  };
  if (allPractices) return [{ key: 'main', groups: [{ key: 'main', items: ALL_PRACTICES_NAV.map(toItem) }] }, settings(ALL_PRACTICES_SETTINGS)];
  if (isProfileFirst(profile)) {
    // §6.8: the profile leads; the practice is one invitation away, not a menu of locked pages.
    return [
      {
        key: 'main',
        groups: [
          {
            key: 'main',
            items: [
              toItem({ href: '/dashboard/profile', label: 'My profile', icon: IdCard, tourId: 'nav-my-profile' }),
              toItem({ href: TAKE_BOOKINGS, label: 'Take bookings', icon: Calendar }),
            ],
          },
        ],
      },
      settings(PROFILE_FIRST_SETTINGS),
    ];
  }
  return [
    { key: 'main', groups: [{ key: 'main', items: MAIN.filter((e) => !e.clinicalOnly || !receptionist).map(toItem) }] },
    {
      key: 'forms',
      label: 'Forms & assessments',
      icon: <ClipboardCheck className="h-3.5 w-3.5" />,
      collapsible: true,
      groups: [{ key: 'forms', items: FORMS.map(toItem) }],
    },
    { key: 'insights', groups: [{ key: 'insights', items: INSIGHTS.map(toItem) }] },
    // B3: Settings is always the last section in the main nav.
    settings(),
  ];
}

/** The nav entry a path belongs to: Overview only on itself, otherwise the longest matching prefix. */
export function activeNavKey(pathname: string, hrefs: string[]): string | undefined {
  const path = pathname === '/' ? '/dashboard' : pathname.replace(/\/+$/, '') || '/';
  let best: string | undefined;
  for (const href of hrefs) {
    const match = href === '/dashboard' ? path === href : path === href || path.startsWith(`${href}/`);
    if (match && (!best || href.length > best.length)) best = href;
  }
  return best;
}

/** Every page the practice menus can lead to, whoever is signed in. */
const EVERY_NAV_HREF = [...MAIN, ...FORMS, ...INSIGHTS, ...SETTINGS, ...SETTINGS_TABS, ...PRACTICE_BOTTOM_NAV, ...PROFILE_FIRST_BOTTOM_NAV, { href: TAKE_BOOKINGS }].map((e) => e.href);

/**
 * Where a switch to another practice lands (docs/plans/2026-12-03-all-practices-view.md,
 * decision 1): the same page there. A page about one record (a session, a
 * client, a form) opens its list, since the record is not in the other
 * practice. A menu page the person's role there doesn't include opens the
 * nearest one it does: a settings tab → Settings, anything else → Today.
 */
export function samePageAt(pathname: string, search: string, profile: NavProfile | null | undefined): string {
  const list = pathname
    .replace(/\/+$/, '')
    .replace(/^\/dashboard\/(sessions|clients)\/[^/]+.*$/, '/dashboard/$1')
    .replace(/^\/dashboard\/settings\/forms\/.+$/, '/dashboard/settings/forms');
  const mine = [
    ...practiceSections(profile, null).flatMap((s) => s.groups.flatMap((g) => g.items.map((i) => i.href))),
    ...bottomNavFor(profile).map((i) => i.href),
    ...settingsTabsFor(profile).map((t) => t.href),
  ];
  const fallback = list.startsWith('/dashboard/settings/') ? '/dashboard/settings' : '/dashboard';
  const tab = list.startsWith('/dashboard/settings/') ? settingsTabsFor(profile).some((t) => list === t.href || list.startsWith(`${t.href}/`)) : true;
  const allowed = tab && (activeNavKey(list, mine) !== undefined || activeNavKey(list, EVERY_NAV_HREF) === undefined);
  if (!allowed) return fallback;
  // Filters and tabs carry over; the practice to open (decision 5) is done with.
  const query = new URLSearchParams(list === pathname.replace(/\/+$/, '') ? search : '');
  query.delete('practice');
  const rest = query.toString();
  return rest ? `${list}?${rest}` : list;
}
