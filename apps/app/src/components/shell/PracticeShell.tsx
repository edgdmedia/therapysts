import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useEntitlements } from '../../utils/entitlements';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { AppShell, PageSkeleton, useToast } from '@therapysts/ui';
import { NotificationBell } from './NotificationBell';
import { HeaderAccountMenu } from './HeaderAccountMenu';
import { PracticeSwitcher } from './PracticeSwitcher';
import { useAuth } from '../../context/AuthContext';
import { activeNavKey, bottomNavFor, isProfileFirst, practiceSections, profileFirstHidden, samePageAt, TAKE_BOOKINGS } from './practiceNav';
import { isAllPracticesPage, setAllPractices, useAllPractices } from './PracticeScope';
import { RouterLink } from './RouterLink';
import { PracticeBrand } from './PracticeBrand';
import { DisplayPrefsSync } from '../DisplayPrefsSync';

const COLLAPSED_KEY = 'unclutter_sidebar_collapsed';

// Storage can be unavailable (private windows, blocked site data); the shell must still work.
function readFlag(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function writeFlag(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* preference only */
  }
}

/**
 * Decision 5 (docs/plans/2026-12-03-all-practices-view.md): a link with
 * `?practice=<profileId>` opens its page at that practice, leaving All
 * practices and switching first when it isn't the current one. True while
 * that is under way, so the page doesn't load from the wrong place meanwhile.
 * `?scope=all` (older links, My week, My hours) turns All practices on.
 */
function useOpenAtPractice(): boolean {
  const { profile, switchPractice } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const params = new URLSearchParams(location.search);
  const want = params.get('practice');
  const scopeAll = params.get('scope') === 'all';
  const pending = Boolean((want || scopeAll) && profile);
  useEffect(() => {
    if (!pending) return;
    const rest = new URLSearchParams(location.search);
    rest.delete('practice');
    rest.delete('scope');
    const target = location.pathname + (rest.toString() ? `?${rest}` : '');
    if (scopeAll && !want) {
      setAllPractices(true);
      navigate(target, { replace: true });
      return;
    }
    setAllPractices(false);
    if (want === String(profile!.id)) {
      navigate(target, { replace: true });
      return;
    }
    switchPractice(want!)
      .then(() => window.location.replace(target))
      .catch(() => {
        toast.error("We couldn't open that practice. Please try again.");
        window.location.replace(samePageAt(location.pathname, rest.toString() ? `?${rest}` : '', profile));
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pending, want, scopeAll]);
  return pending;
}

export function PracticeShell({ banner, children }: { banner?: ReactNode; children: ReactNode }) {
  const { profile } = useAuth();
  const location = useLocation();
  const switching = useOpenAtPractice();
  const all = useAllPractices().on;
  // A page that belongs to one practice is that practice, not All practices.
  useEffect(() => {
    if (all && !switching && !isAllPracticesPage(location.pathname)) setAllPractices(false);
  }, [all, switching, location.pathname]);
  const plan = useEntitlements();
  const [collapsed, setCollapsed] = useState(() => readFlag(COLLAPSED_KEY) === '1');
  // A section is open when the page you are on is inside it; a click overrides
  // that until you go somewhere else. Nothing is remembered between visits.
  const [toggled, setToggled] = useState<Record<string, boolean>>({});

  const sections = useMemo(() => practiceSections(profile, plan, all), [profile, plan, all]);
  const hrefs = useMemo(
    () => [...sections.flatMap((s) => s.groups.flatMap((g) => g.items.map((i) => i.href))), ...bottomNavFor(profile, all).map((i) => i.href)],
    [sections, profile, all],
  );
  const activeKey = activeNavKey(location.pathname, hrefs);
  const openSections = useMemo(() => {
    const out: Record<string, boolean> = {};
    for (const s of sections) {
      if (!s.collapsible) continue;
      out[s.key] = toggled[s.key] ?? s.groups.some((g) => g.items.some((i) => i.href === activeKey));
    }
    return out;
  }, [sections, activeKey, toggled]);
  // A click only overrides the section you are in; going elsewhere decides again.
  useEffect(() => {
    setToggled({});
  }, [location.pathname]);

  return (
    <AppShell
      sidebar={{
        sections,
        activeKey,
        LinkComponent: RouterLink,
        brand: (mode) => <PracticeBrand mode={mode} />,
        // B1: the account menu moved to the header bar — no sidebar footer account.
        openSections,
        onSectionToggle: (key, open) => setToggled((prev) => ({ ...prev, [key]: open })),
      }}
      collapsed={collapsed}
      onCollapsedChange={(next) => {
        setCollapsed(next);
        writeFlag(COLLAPSED_KEY, next ? '1' : '0');
      }}
      bottomNav={{
        items: bottomNavFor(profile, all).map((i) => ({ key: i.href, label: i.label, href: i.href, icon: <i.icon strokeWidth={2.5} /> })),
        active: activeKey,
        LinkComponent: RouterLink,
      }}
      banner={banner}
      headerStart={<PracticeSwitcher />}
      header={
        <>
          <NotificationBell allHref="/dashboard/notifications" />
          <HeaderAccountMenu />
        </>
      }
    >
      <DisplayPrefsSync />
      {switching ? (
        <PageSkeleton />
      ) : isProfileFirst(profile) && profileFirstHidden(location.pathname) ? (
        // Profile first: the practice's pages wait behind Take bookings.
        <Navigate to={TAKE_BOOKINGS} replace />
      ) : (
        children
      )}
    </AppShell>
  );
}
