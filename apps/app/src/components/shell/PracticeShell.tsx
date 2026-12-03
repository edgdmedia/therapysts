import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useEntitlements } from '../../utils/entitlements';
import { useLocation } from 'react-router-dom';
import { AppShell, PageSkeleton, useToast } from '@therapysts/ui';
import { NotificationBell } from './NotificationBell';
import { HeaderAccountMenu } from './HeaderAccountMenu';
import { PracticeSwitcher } from './PracticeSwitcher';
import { useAuth } from '../../context/AuthContext';
import { activeNavKey, bottomNavFor, practiceSections, samePageAt } from './practiceNav';
import { RouterLink } from './RouterLink';
import { PracticeBrand } from './PracticeBrand';
import { DisplayPrefsSync } from '../DisplayPrefsSync';

const COLLAPSED_KEY = 'unclutter_sidebar_collapsed';
// Each collapsible section remembers whether it was left open: forms, booking, …
const sectionOpenKey = (key: string) => `unclutter_sidebar_${key}_open`;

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
 * `?practice=<profileId>` opens its page at that practice, switching first
 * when it isn't the current one. True while the switch is under way, so the
 * page doesn't load from the wrong practice in the meantime.
 */
function useOpenAtPractice(): boolean {
  const { profile, switchPractice } = useAuth();
  const toast = useToast();
  const want = new URLSearchParams(useLocation().search).get('practice');
  const pending = Boolean(want && profile && want !== String(profile.id));
  useEffect(() => {
    if (!pending) return;
    const here = new URL(window.location.href);
    here.searchParams.delete('practice');
    switchPractice(want!)
      .then(() => window.location.replace(here.pathname + here.search))
      .catch(() => {
        toast.error("We couldn't open that practice. Please try again.");
        window.location.replace(samePageAt(here.pathname, here.search, profile));
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pending, want]);
  return pending;
}

export function PracticeShell({ banner, children }: { banner?: ReactNode; children: ReactNode }) {
  const { profile } = useAuth();
  const switching = useOpenAtPractice();
  const plan = useEntitlements();
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(() => readFlag(COLLAPSED_KEY) === '1');
  const [openSections, setOpenSections] = useState<Record<string, boolean>>(() => ({
    forms: readFlag(sectionOpenKey('forms')) !== '0',
    booking: readFlag(sectionOpenKey('booking')) !== '0',
  }));

  const sections = useMemo(() => practiceSections(profile, plan), [profile, plan]);
  const hrefs = useMemo(
    () => [...sections.flatMap((s) => s.groups.flatMap((g) => g.items.map((i) => i.href))), ...bottomNavFor(profile).map((i) => i.href)],
    [sections, profile],
  );
  const activeKey = activeNavKey(location.pathname, hrefs);

  return (
    <AppShell
      sidebar={{
        sections,
        activeKey,
        LinkComponent: RouterLink,
        brand: (mode) => <PracticeBrand mode={mode} />,
        // B1: the account menu moved to the header bar — no sidebar footer account.
        openSections,
        onSectionToggle: (key, open) => {
          setOpenSections((prev) => ({ ...prev, [key]: open }));
          writeFlag(sectionOpenKey(key), open ? '1' : '0');
        },
      }}
      collapsed={collapsed}
      onCollapsedChange={(next) => {
        setCollapsed(next);
        writeFlag(COLLAPSED_KEY, next ? '1' : '0');
      }}
      bottomNav={{
        items: bottomNavFor(profile).map((i) => ({ key: i.href, label: i.label, href: i.href, icon: <i.icon strokeWidth={2.5} /> })),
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
      {switching ? <PageSkeleton /> : children}
    </AppShell>
  );
}
