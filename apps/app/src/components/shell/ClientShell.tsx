import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { AppShell, useBrand } from '@therapysts/ui';
import { useAuth } from '../../context/AuthContext';
import { PracticeLogo } from '../public/PracticeLogo';
import { PortalDataProvider, usePortalData } from '../../pages/client/portal/PortalDataContext';
import { PortalSignIn } from '../../pages/client/portal/PortalSignIn';
import { CLIENT_BOTTOM_NAV, CLIENT_NAV, clientSections } from './clientNav';
import { activeNavKey } from './practiceNav';
import { RouterLink } from './RouterLink';
import { ClientAccountMenu } from './ClientAccountMenu';
import { getBookingUrl, getSubdomainTenantSlug } from '../../utils/apiClient';
import { loadClientPractices } from '../../pages/client/portal/allPractices';
import { NotificationBell } from './NotificationBell';

const HREFS = CLIENT_NAV.map((i) => i.href);

/**
 * POR-03: the portal in the same frame as the practice and admin apps, in the
 * practice's brand. Signed out there is no frame at all: only the sign-in card,
 * so the page can never claim both states at once (POR-06).
 */
export function ClientShell({ children }: { children: ReactNode }) {
  const { isAuthenticated, profile } = useAuth();
  if (!isAuthenticated) return <PortalSignIn />;
  // Signed in for one practice on another's address: never show one practice's sessions under another's name.
  const hostSlug = hostPracticeSlug();
  if (hostSlug && profile?.tenantSlug && hostSlug !== profile.tenantSlug) return <MoveToPractice hostSlug={hostSlug} ownSlug={profile.tenantSlug} />;
  return (
    <PortalDataProvider>
      <ClientFrame>{children}</ClientFrame>
    </PortalDataProvider>
  );
}

function ClientFrame({ children }: { children: ReactNode }) {
  const brand = useBrand();
  const { formsTodo } = usePortalData();
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem('client-sidebar-collapsed') === '1');
  const sections = useMemo(() => clientSections(formsTodo ?? undefined), [formsTodo]);
  const activeKey = activeNavKey(location.pathname, HREFS);

  return (
    <AppShell
      sidebar={{
        sections,
        activeKey,
        LinkComponent: RouterLink,
        brand: (mode) => (
          <div className="flex items-center gap-2.5 min-w-0">
            <PracticeLogo name={brand.name || 'Therapysts'} logoUrl={brand.logoUrl} size={mode === 'rail' ? 32 : 36} color={brand.primaryColor || '#0F3A53'} />
            {mode !== 'rail' ? <span className="truncate text-[14.5px] font-bold text-[var(--desk-text)]">{brand.name}</span> : null}
          </div>
        ),
        account: (mode) => <ClientAccountMenu mode={mode} />,
      }}
      collapsed={collapsed}
      onCollapsedChange={(next) => {
        setCollapsed(next);
        localStorage.setItem('client-sidebar-collapsed', next ? '1' : '0');
      }}
      bottomNav={{
        items: CLIENT_BOTTOM_NAV.map((i) => ({ key: i.href, label: i.label, href: i.href, icon: <i.icon strokeWidth={2.5} /> })),
        active: activeKey,
        LinkComponent: RouterLink,
      }}
      header={<NotificationBell allHref="/portal/notifications" />}
    >
      {children}
    </AppShell>
  );
}

/** The practice of this address, when it is one of our subdomains (a custom domain has its own sign-in). */
function hostPracticeSlug(): string | null {
  const slug = getSubdomainTenantSlug();
  return slug && !slug.includes('.') ? slug : null;
}

/** Into this practice's portal when the client is one here too; otherwise back to their own. */
function MoveToPractice({ hostSlug, ownSlug }: { hostSlug: string; ownSlug: string }) {
  const { switchClientPractice } = useAuth();
  useEffect(() => {
    // The new profile is cached, so the shell re-renders here; no reload, so no loop.
    loadClientPractices()
      .then((list) => {
        const here = list.find((p) => p.slug === hostSlug);
        return here ? switchClientPractice(here.profileId) : Promise.reject(new Error('not a client here'));
      })
      .catch(() => window.location.replace(`${getBookingUrl(ownSlug)}/portal`));
  }, [hostSlug, ownSlug, switchClientPractice]);
  return (
    <p role="status" className="p-8 text-center text-[14px] text-[var(--desk-text-muted)]">
      Opening your portal…
    </p>
  );
}
