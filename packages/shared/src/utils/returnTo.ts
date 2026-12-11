/**
 * Where to send someone after signing in, from a `returnTo` the page was
 * given. Only this site's own paths are allowed: an address from anywhere
 * else would turn the sign-in page into an open redirect.
 *
 * The origin is passed in rather than read from `window`, so the same rule
 * holds in a browser, a mobile app and a test.
 */
export function isSafeReturnPath(path: string | null | undefined, origin: string): path is string {
  if (!path || typeof path !== 'string') return false;
  // Only same-site paths starting with a single '/'
  if (!path.startsWith('/')) return false;
  if (path.startsWith('//')) return false;
  // Disallow protocol-relative and full URLs
  if (/^[a-z][a-z0-9+.-]*:/i.test(path)) return false;
  // Reject backslashes and control characters
  if (/[\\]/.test(path)) return false;
  if (/[\u0000-\u001F\u007F]/.test(path)) return false;
  // Confirm same-origin via URL constructor
  try {
    const url = new URL(path, origin);
    if (url.origin !== origin) return false;
  } catch {
    return false;
  }
  return true;
}

export function resolveReturnTo(
  stateReturnTo: string | null | undefined,
  searchParamsReturnTo: string | null | undefined,
  origin: string,
  fallback = '/portal',
): string {
  const candidate = stateReturnTo ?? searchParamsReturnTo ?? null;
  return isSafeReturnPath(candidate, origin) ? candidate : fallback;
}