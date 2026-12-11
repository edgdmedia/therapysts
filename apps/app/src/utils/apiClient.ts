/**
 * apiClient.ts
 * The web app's API client: the shared core (@therapysts/shared) wired to
 * this browser — where the API is, the CSRF cookie, the practice's slug, and
 * the sign-in/sign-out paths.
 *
 * SECURITY (httpOnly cookie auth):
 * - The access & refresh tokens live in httpOnly cookies set by the API.
 * JS can never read them (immune to XSS via document.cookie).
 * - State-changing requests carry an X-CSRF-Token header sourced from a
 * readable `therapysts_csrf` cookie (double-submit pattern).
 * - On a 401 the client tries POST /v1/auth/refresh (single-flight) and
 * replays the original request once; if refresh fails, the session is
 * torn down via a session-expired handler.
 */

import { ApiError, createApiClient, isStateChanging, type EntitlementRequired } from '@therapysts/shared';
import { APP_HOST, MARKETING_HOST, PRODUCTION_API_ORIGIN, PRODUCTION_APP_ORIGIN, TENANT_ROOT_DOMAIN } from '../config/domains';

export { ApiError };
export type { EntitlementRequired };

// '' in development: same origin, through the dev server's /v1 proxy (vite.config).
const DEFAULT_API_BASE = import.meta.env.DEV ? '' : PRODUCTION_API_ORIGIN;
/** The configured API origin, used everywhere except a practice's custom domain. */
const CONFIGURED_API_BASE = import.meta.env.VITE_API_URL || DEFAULT_API_BASE;

/**
 * Whether this page is on a practice's own domain (e.g. chente.com), rather
 * than our zone, a local host or a Pages preview. Worked out from the host,
 * the same way the app works out which practice it's serving.
 */
export function isPracticeCustomDomain(hostname: string): boolean {
  const host = hostname.toLowerCase();
  if (!host || host === 'localhost' || host.endsWith('.localhost')) return false;
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.includes(':')) return false;
  if (host.endsWith('.pages.dev')) return false;
  return host !== TENANT_ROOT_DOMAIN && !host.endsWith(`.${TENANT_ROOT_DOMAIN}`);
}

/**
 * Where API calls go from this page. On a practice's custom domain the API is
 * served first-party at {host}/api by the tenant router, so sign-in cookies
 * belong to that domain (spec §6.16); a third-party API origin there is
 * blocked by browsers. Everywhere else, the configured API origin.
 */
export function resolveApiBase(hostname: string, origin: string): string {
  return isPracticeCustomDomain(hostname) ? `${origin}/api` : CONFIGURED_API_BASE;
}

export const API_BASE =
  typeof window === 'undefined' ? CONFIGURED_API_BASE : resolveApiBase(window.location.hostname, window.location.origin);

// Not `demo`: the demo workspace owns that slug (the API's reserved-slugs.ts
// keeps it from anyone else), and its booking page is a practice page.
const RESERVED_SUBDOMAINS = new Set([
  'www', 'app', 'os', 'admin', 'api', 'book', 'mail', 'docs', 'help', 'blog',
  'status', 'support', 'cdn', 'assets', 'static', 'dev', 'staging', 'test', 'ns1', 'ns2', 'profiles', 'directory'
]);

/**
 * What this host is. Platform admin has no host of its own: it lives at
 * /admin on the app (the old admin.<root> rule only redirected / to /admin).
 */
export function getAppType(): 'app' | 'booking' | 'marketing' {
  if (typeof window === 'undefined') return 'marketing';
  const host = window.location.hostname.toLowerCase();

  if (host === APP_HOST || host === 'app.localhost' || host === 'localhost') return 'app';
  if (host === MARKETING_HOST || host === `www.${MARKETING_HOST}`) return 'marketing';

  return 'booking';
}

export function getSubdomainTenantSlug(): string | null {
  if (typeof window === 'undefined') return null;
  const host = window.location.hostname;

  // Local testing support (e.g. my-clinic.localhost)
  if (host.endsWith('.localhost')) {
    const slug = host.replace('.localhost', '');
    if (!RESERVED_SUBDOMAINS.has(slug) && slug !== 'localhost') {
      return slug;
    }
    return null;
  }

  // Practice subdomains of the tenant root domain
  if (host.endsWith(`.${TENANT_ROOT_DOMAIN}`)) {
    const slug = host.slice(0, -(TENANT_ROOT_DOMAIN.length + 1));
    if (!RESERVED_SUBDOMAINS.has(slug)) {
      return slug;
    }
    return null;
  }

  // Custom domains: the same test that picks the API base, so the two agree
  if (isPracticeCustomDomain(host) && host !== MARKETING_HOST && host !== `www.${MARKETING_HOST}` && host !== APP_HOST) {
    return host; // The backend should resolve the custom domain to a tenant slug
  }

  return null;
}

export const TENANT_SLUG = import.meta.env.VITE_TENANT_SLUG || getSubdomainTenantSlug() || '';

function resolveAppBase(): string {
  if (!import.meta.env.DEV || typeof window === 'undefined') return PRODUCTION_APP_ORIGIN;
  const { hostname, origin, port } = window.location;
  if (hostname === 'localhost' || hostname === 'app.localhost') return origin;
  return `http://localhost${port ? `:${port}` : ''}`;
}

const DEFAULT_APP_BASE = resolveAppBase();
export const APP_BASE_URL = import.meta.env.VITE_APP_URL || DEFAULT_APP_BASE;

export function getBookingUrl(slug: string): string {
  if (!slug) return APP_BASE_URL;
  if (import.meta.env.DEV && typeof window !== 'undefined') {
    return `http://${slug}.localhost${window.location.port ? `:${window.location.port}` : ''}`;
  }
  return `https://${slug}.${TENANT_ROOT_DOMAIN}`;
}

/**
 * The address clients book this practice at.
 *
 * Takes the slug from the signed-in session, never from the page's own host:
 * staff work on the app host, which has no practice subdomain, so reading it
 * from the host produced an address with an empty subdomain. A custom
 * domain is only used once verified; until then it does not reach the app.
 */
export function practiceBookingUrl(
  slug: string | null | undefined,
  customDomain?: string | null,
  customDomainStatus?: string | null,
): string {
  const domain = customDomain?.trim();
  if (domain && customDomainStatus === 'ACTIVE') {
    return domain.startsWith('http') ? domain : `https://${domain}`;
  }
  return getBookingUrl(slug || TENANT_SLUG);
}

const CSRF_COOKIE = 'therapysts_csrf';

// Requests that never refresh-and-retry on a 401: a wrong password is not an
// expired session. /v1/auth/status is deliberately absent: the access cookie
// lasts 15 minutes and the refresh cookie is only sent to /v1/auth/refresh, so
// the page-load sign-in check must refresh like any other request, or a page
// opened after a quiet spell signs a signed-in person out.
const AUTH_PATHS = [
  '/v1/auth/login',
  '/v1/auth/register',
  '/v1/auth/refresh',
];

const AUTH_PUBLIC_PATHS = new Set([
  '/v1/auth/login',
  '/v1/auth/register',
  '/v1/auth/forgot-password',
  '/v1/auth/reset-password',
  '/v1/auth/verify-email',
  '/v1/auth/resend-verification',
]);

type SessionExpiredHandler = () => void;
let onSessionExpired: SessionExpiredHandler | null = null;

let refreshing: Promise<boolean> | null = null;

export function setSessionExpiredHandler(handler: SessionExpiredHandler): void {
  onSessionExpired = handler;
}

let memoryCsrfToken: string | null = null;

export function setMemoryCsrfToken(token: string) {
  memoryCsrfToken = token;
}

function getCsrfToken(): string | null {
  if (memoryCsrfToken) return memoryCsrfToken;
  const match = typeof document !== 'undefined'
    ? document.cookie.split('; ').find((row) => row.startsWith(`${CSRF_COOKIE}=`))
    : null;
  return match ? decodeURIComponent(match.slice(CSRF_COOKIE.length + 1)) : null;
}

/** The headers every request carries: JSON, the CSRF token on state-changing calls, and the practice's slug. */
function buildHeaders(method: string, path: string): Record<string, string> {
  const headers: Record<string, string> = {};
  if (isStateChanging(method)) {
    const csrf = getCsrfToken();
    if (csrf) headers['X-CSRF-Token'] = csrf;
  }
  // Public booking calls need this most of all: the API is reached at
  // its own host, so its Host never names the practice, and without
  // the header a client's booking page could load neither services nor times.
  // The sign-in and sign-out calls never carried it, and still don't.
  if (!AUTH_PUBLIC_PATHS.has(path) && !AUTH_PATHS.includes(path) && TENANT_SLUG) headers['X-Tenant-Slug'] = TENANT_SLUG;
  return headers;
}

async function requestRefresh(): Promise<boolean> {
  if (!refreshing) {
    refreshing = (async () => {
      try {
        const response = await fetch(`${API_BASE}/v1/auth/refresh`, {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json', ...buildHeaders('POST', '/v1/auth/refresh') },
        });
        if (response.ok) {
          const data = await response.json().catch(() => null);
          if (data && typeof data === 'object' && 'csrfToken' in data && typeof data.csrfToken === 'string') {
            memoryCsrfToken = data.csrfToken;
          }
        }
        return response.ok;
      } catch {
        return false;
      } finally {
        refreshing = null;
      }
    })();
  }
  return refreshing;
}

export async function clearSession(): Promise<void> {
  try {
    await fetch(`${API_BASE}/v1/auth/logout`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', ...buildHeaders('POST', '/v1/auth/logout') },
    });
  } catch {
    // Best-effort — the httpOnly cookies are invalidated server-side on expiry.
  }
}

/** Fired on window for every 402 ENTITLEMENT_REQUIRED, so one prompt can offer the upgrade wherever the call was made. */
export const ENTITLEMENT_REQUIRED_EVENT = 'unclutter:entitlement-required';

function announceEntitlementRequired(detail: EntitlementRequired) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent<EntitlementRequired>(ENTITLEMENT_REQUIRED_EVENT, { detail }));
}

const client = createApiClient({
  baseUrl: API_BASE,
  credentials: 'include',
  headers: buildHeaders,
  refresh: requestRefresh,
  noRefreshPaths: AUTH_PATHS,
  onSessionExpired: async () => {
    onSessionExpired?.();
    await clearSession();
  },
  onEntitlementRequired: announceEntitlementRequired,
});

/** The request function, with the web app's headers, cookies and refresh. */
export const apiRequest = client.request;

// ── Shorthand helpers ─────────────────────────────────────────────────────────
export const api = {
  get: client.get,
  post: client.post,
  put: client.put,
  /** The base URL requests resolve against — for EventSource and plain links. */
  baseUrl: API_BASE,
  patch: client.patch,
  delete: client.delete,
};

/**
 * Downloads a file from an authenticated endpoint (CSV, PDF…) and hands it to
 * the browser as a save.
 *
 * GET (no body): used for hours exports, consent CSV, profile PDFs.
 * POST (with body): used for document generation endpoints that need a JSON
 * payload. The same CSRF and tenant headers `apiRequest` uses for POST are
 * applied via `buildHeaders`.
 *
 * Refreshes the session once on a 401, like apiRequest.
 */
export async function apiDownload(
  path: string,
  filename: string,
  opts?: { body?: unknown },
  _retried = false,
): Promise<void> {
  const body = opts?.body;
  const method = body !== undefined ? 'POST' : 'GET';
  const headers = { 'Content-Type': 'application/json', ...buildHeaders(method, path) };

  const response = await fetch(`${API_BASE}${path}`, {
    method,
    headers,
    credentials: 'include',
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });

  if (response.status === 401 && !_retried) {
    if (await requestRefresh()) return apiDownload(path, filename, opts, true);
    onSessionExpired?.();
    await clearSession();
    throw new Error('Your session has expired. Please sign in again.');
  }
  if (!response.ok) {
    let message = `Download failed (${response.status})`;
    try {
      message = (await response.json())?.message || message;
    } catch {
      // not JSON
    }
    throw new Error(message);
  }

  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
