/**
 * Only this site's own pages are opened from a notification: a link that is
 * a path stays on this address; a full address must be this one too.
 */
export function sameOriginPath(link: string | null | undefined, origin: string): string {
  if (!link) return '/';
  try {
    const url = new URL(link, origin);
    return url.origin === origin ? `${url.pathname}${url.search}${url.hash}` : '/';
  } catch {
    return '/';
  }
}
