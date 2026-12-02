/**
 * Each dashboard page's code is downloaded the first time it's opened, which
 * left the content area waiting on every first click. Once someone is signed
 * in and the browser is idle, fetch the main pages' code in the background,
 * one at a time, so most clicks find it already there. Vite shares these
 * modules with the `lazy()` routes in App.tsx, so nothing loads twice.
 *
 * Skipped on a connection that asks to save data or is 2G.
 */
const MAIN_PAGES: Array<() => Promise<unknown>> = [
  () => import('../pages/practice/DashboardPage'),
  () => import('../pages/practice/SessionsPage'),
  () => import('../pages/practice/ClientsPage'),
  () => import('../pages/practice/SchedulePage'),
  () => import('../pages/practice/SessionDetailPage'),
  () => import('../pages/practice/ClientDetailPage'),
  () => import('../pages/practice/NotificationsPage'),
  () => import('../pages/practice/profile/ProfilePage'),
  () => import('../pages/practice/settings/SettingsPage'),
  () => import('../pages/practice/HoursLogPage'),
  () => import('../pages/practice/AssessmentsPage'),
  () => import('../pages/practice/SubmissionsPage'),
  () => import('../pages/practice/RequestsPage'),
  () => import('../pages/practice/AnalyticsPage'),
];

let started = false;

type IdleWindow = Window & { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number };

function idle(cb: () => void) {
  const w = window as IdleWindow;
  if (w.requestIdleCallback) w.requestIdleCallback(cb, { timeout: 3000 });
  else window.setTimeout(cb, 1500);
}

function slowConnection(): boolean {
  const c = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  return !!c && (c.saveData === true || /(^|-)2g$/.test(c.effectiveType ?? ''));
}

export function prefetchMainPages(pages: Array<() => Promise<unknown>> = MAIN_PAGES): boolean {
  if (started || typeof window === 'undefined' || slowConnection()) return false;
  started = true;
  const queue = [...pages];
  const next = () => {
    const load = queue.shift();
    if (!load) return;
    // One at a time, each when the browser is free, so the current page never competes.
    load().catch(() => undefined).finally(() => idle(next));
  };
  idle(next);
  return true;
}

/** For tests. */
export function __resetPrefetch() {
  started = false;
}
