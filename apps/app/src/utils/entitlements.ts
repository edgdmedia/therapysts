import { useEffect, useState } from 'react';
import type { EntitlementSummary, ProfileEntitlements } from '@therapysts/shared';
import { api } from './apiClient';

/**
 * The practice's plan and what it includes, from GET /v1/tenant/entitlements,
 * so a screen can show a feature as locked before the API refuses it. Null
 * while loading or if it could not be read: callers then show the feature and
 * let the API's 402 say no, rather than locking something that may be included.
 *
 * The types and the rules live in @therapysts/shared; this is the request.
 */
export function useEntitlements(enabled = true): EntitlementSummary | null {
  const [summary, setSummary] = useState<EntitlementSummary | null>(null);
  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    api
      .get<EntitlementSummary>('/v1/tenant/entitlements')
      .then((s) => {
        if (!cancelled && s && typeof s === 'object' && 'entitlements' in s) setSummary(s);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [enabled]);
  return summary;
}

/**
 * The signed-in person's profile entitlements, from their best qualifying
 * practice plan. Null while loading or unreadable, so the screen leaves the
 * feature visible and lets the API's 402 say no.
 */
export function useProfileEntitlements(enabled = true): ProfileEntitlements | null {
  const [entitlements, setEntitlements] = useState<ProfileEntitlements | null>(null);
  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    api
      .get<ProfileEntitlements>('/v1/me/profile-entitlements')
      .then((e) => {
        if (!cancelled && e && typeof e === 'object' && 'downloadablePdf' in e) setEntitlements(e);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [enabled]);
  return entitlements;
}