import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { useOptionalAuth } from '../../context/AuthContext';
import { cachedPractices, loadPractices } from './practiceList';

/**
 * "All practices" (docs/plans/2026-12-03-all-practices-view.md, phase 4): a
 * choice in the practice switcher, next to each practice. While it is on,
 * the pages that can add up across practices show the person's own work at
 * every practice; the rest of the menu is hidden. Offered only to someone
 * with their own clinical work in two or more practices (the front desk books
 * for others, so has no "all" of its own), and on by default for them.
 * Remembered on this device.
 */
const KEY = 'therapysts:all-practices';
const listeners = new Set<() => void>();

function read(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

export function setAllPractices(on: boolean) {
  try {
    localStorage.setItem(KEY, on ? '1' : '0');
  } catch {
    /* preference only */
  }
  listeners.forEach((l) => l());
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** The pages that work across practices. Anywhere else is one practice. */
export const ALL_PRACTICES_PAGES = [
  '/dashboard',
  // The public profile is the person's, shown wherever they work.
  '/dashboard/profile',
  '/dashboard/schedule',
  '/dashboard/sessions',
  '/dashboard/settings/availability',
  '/dashboard/notifications',
  '/dashboard/settings/account',
];

export const isAllPracticesPage = (pathname: string) => ALL_PRACTICES_PAGES.includes(pathname.replace(/\/+$/, '') || '/');

export function useAllPractices() {
  const profile = useOptionalAuth()?.profile;
  const [practiceCount, setPracticeCount] = useState(() => cachedPractices().length);
  useEffect(() => {
    loadPractices().then((list) => setPracticeCount(list.length)).catch(() => undefined);
  }, []);
  const stored = useSyncExternalStore(subscribe, read, () => null);
  const available = practiceCount > 1 && (profile?.permissions ?? []).includes('clinical.record');
  const on = available && stored !== '0';
  return { available, on, setOn: setAllPractices };
}

/** A page with an All practices form: that form while All practices is on. */
export function AllPracticesOr({ all, children }: { all: React.ReactNode; children: React.ReactNode }) {
  return <>{useAllPractices().on ? all : children}</>;
}
