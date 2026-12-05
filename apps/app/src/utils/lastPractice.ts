import { getBookingUrl } from './apiClient';

const KEY = 'therapysts:last-practice';

/** A client's practice, kept so the app's own host can send them back to its branded portal. */
export function rememberPractice(slug: string | null | undefined): void {
  if (!slug) return;
  try {
    localStorage.setItem(KEY, slug);
  } catch {
    // Private mode or storage full: the fallback page still works.
  }
}

const MANY = 'therapysts:many-practices';

/** A client of several practices signs out to Therapysts' own sign-in, then sees them all; one practice, to its branded one. */
export function setManyPractices(many: boolean): void {
  try {
    if (many) localStorage.setItem(MANY, '1');
    else localStorage.removeItem(MANY);
  } catch {
    // As above.
  }
}

/** The portal of the practice a client last used, or null when there is none (or they have several). */
export function lastPracticePortal(path = '/portal'): string | null {
  let slug: string | null = null;
  try {
    if (localStorage.getItem(MANY)) return null;
    slug = localStorage.getItem(KEY);
  } catch {
    return null;
  }
  // Slugs are DNS labels; anything else is not ours to redirect to.
  if (!slug || !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(slug)) return null;
  return `${getBookingUrl(slug)}${path.startsWith('/') && !path.startsWith('//') ? path : '/portal'}`;
}
