/**
 * A practice's installable app (PWA). The app bundle's own manifest and icons
 * are the staff app's ("Therapysts Desk"); on a practice's address these paths
 * answer with the practice's own instead, from the API, so a client who
 * installs the portal gets the practice's name, colour and logo.
 */

const ICON = /^\/app-icon-(180|192|512)\.png$/;

/** The API path for a practice-app file at `pathname`, or null if it is not one. */
export function practiceAppApiPath(pathname: string, host: string): string | null {
  const h = encodeURIComponent(host);
  if (pathname === '/manifest.webmanifest') return `/v1/tenant/public/app-manifest/${h}`;
  // iPhone reads this one for the home-screen icon (index.html links it).
  if (pathname === '/apple-touch-icon.png') return `/v1/tenant/public/app-icon/${h}/180`;
  const icon = ICON.exec(pathname);
  return icon ? `/v1/tenant/public/app-icon/${h}/${icon[1]}` : null;
}

const TIMEOUT_MS = 5000;

/**
 * Serves the file from the edge cache, else from the API (which sets how long
 * it may be kept). Null when the API can't answer: the caller then serves the
 * bundle's own file, which for an icon is the Therapysts one, better than none.
 */
export async function practiceAppFile(request: Request, apiBase: string, apiPath: string, cache: Cache): Promise<Response | null> {
  const cacheKey = new Request(request.url, { method: 'GET' });
  try {
    const hit = await cache.match(cacheKey);
    if (hit) return hit;
  } catch {
    // A cache failure is not a reason to fail the request.
  }
  let response: Response;
  try {
    response = await fetch(`${apiBase}${apiPath}`, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  } catch {
    return null;
  }
  if (!response.ok) return null;
  const headers = new Headers();
  for (const name of ['content-type', 'cache-control', 'x-content-type-options']) {
    const value = response.headers.get(name);
    if (value) headers.set(name, value);
  }
  const out = new Response(response.body, { status: 200, headers });
  try {
    await cache.put(cacheKey, out.clone());
  } catch {
    // Served uncached.
  }
  return out;
}
