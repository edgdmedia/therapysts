import { LAST_PRACTICE_KEY, MANY_PRACTICES_KEY, lastPracticePortalFor } from '@therapysts/shared';
import { getBookingUrl } from './apiClient';

/**
 * A client's practice, kept so the app's own host can send them back to its
 * branded portal. The rules live in @therapysts/shared; this is the part that
 * needs a browser's storage.
 */

export function rememberPractice(slug: string | null | undefined): void {
  if (!slug) return;
  try {
    localStorage.setItem(LAST_PRACTICE_KEY, slug);
  } catch {
    // Private mode or storage full: the fallback page still works.
  }
}

/** A client of several practices signs out to Therapysts' own sign-in, then sees them all; one practice, to its branded one. */
export function setManyPractices(many: boolean): void {
  try {
    if (many) localStorage.setItem(MANY_PRACTICES_KEY, '1');
    else localStorage.removeItem(MANY_PRACTICES_KEY);
  } catch {
    // As above.
  }
}

/** The portal of the practice a client last used, or null when there is none (or they have several). */
export function lastPracticePortal(path = '/portal'): string | null {
  let slug: string | null = null;
  let many = false;
  try {
    many = Boolean(localStorage.getItem(MANY_PRACTICES_KEY));
    slug = localStorage.getItem(LAST_PRACTICE_KEY);
  } catch {
    return null;
  }
  return lastPracticePortalFor(slug, many, getBookingUrl, path);
}