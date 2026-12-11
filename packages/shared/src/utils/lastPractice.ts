/**
 * A client's last practice, kept so the app's own host can send them back to
 * its branded portal. The rules live here; where the slug is kept (a
 * browser's localStorage, a phone's storage) is the platform's business.
 */

export const LAST_PRACTICE_KEY = 'therapysts:last-practice';
export const MANY_PRACTICES_KEY = 'therapysts:many-practices';

/** Slugs are DNS labels; anything else is not ours to redirect to. */
export function isPracticeSlug(slug: string | null | undefined): slug is string {
  return Boolean(slug) && /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(String(slug));
}

/**
 * The portal of the practice a client last used, or null when there is none
 * (or they have several). `bookingUrl` is where that practice is served.
 */
export function lastPracticePortalFor(
  slug: string | null | undefined,
  manyPractices: boolean,
  bookingUrl: (slug: string) => string,
  path = '/portal',
): string | null {
  if (manyPractices) return null;
  if (!isPracticeSlug(slug)) return null;
  return `${bookingUrl(slug)}${path.startsWith('/') && !path.startsWith('//') ? path : '/portal'}`;
}