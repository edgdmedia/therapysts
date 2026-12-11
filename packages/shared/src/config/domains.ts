/**
 * The addresses the product is served at, as plain values.
 *
 * The web app reads them from its build settings (apps/app/src/config/domains.ts)
 * and passes them in; a mobile app passes its own. Nothing here reads the
 * environment, so the same code runs anywhere.
 */

export interface DomainConfig {
  /** Practice subdomains are `{slug}.<root>`. */
  tenantRootDomain: string;
  /** The app in production, e.g. https://therapysts.app. */
  appOrigin: string;
  /** The marketing site in production. */
  marketingOrigin: string;
}

export const DEFAULT_DOMAINS: DomainConfig = {
  tenantRootDomain: 'therapysts.app',
  appOrigin: 'https://therapysts.app',
  marketingOrigin: 'https://therapysts.com',
};

const trimSlash = (value: string) => value.replace(/\/+$/, '');

/** The host of an origin, lowercased; '' when it is not a URL. */
export function hostOf(origin: string): string {
  try {
    return new URL(origin).hostname.toLowerCase();
  } catch {
    return '';
  }
}

/** The address clients book a practice at: `https://{slug}.{root}`. */
export function bookingUrlFor(slug: string, domains: DomainConfig = DEFAULT_DOMAINS): string {
  if (!slug) return trimSlash(domains.appOrigin);
  return `https://${slug}.${domains.tenantRootDomain}`;
}

/**
 * The address clients book this practice at. A custom domain is only used
 * once verified; until then it does not reach the app.
 */
export function practiceBookingUrlFor(
  slug: string | null | undefined,
  customDomain?: string | null,
  customDomainStatus?: string | null,
  domains: DomainConfig = DEFAULT_DOMAINS,
): string {
  const domain = customDomain?.trim();
  if (domain && customDomainStatus === 'ACTIVE') {
    return domain.startsWith('http') ? domain : `https://${domain}`;
  }
  return bookingUrlFor(slug || '', domains);
}