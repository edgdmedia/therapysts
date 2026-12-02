/**
 * The profiles site's one domain config (spec §4.1a). The values come from
 * the Worker's vars (wrangler.jsonc); these defaults are today's addresses.
 * No other file in apps/profiles may spell out a production domain
 * (apps/api/src/domain-literals.spec.ts).
 */
export interface ProfilesEnv {
  PROFILE_PUBLIC_URL?: string;
  API_URL?: string;
  APP_URL?: string;
  MEDIA_URL?: string;
  /** The domain of the published contact mailboxes, as on the marketing site. */
  CONTACT_EMAIL_DOMAIN?: string;
}

export interface ProfilesConfig {
  /** This site: https://therapysts.com (profiles moved straight to their target domain, §4.1b). */
  publicOrigin: string;
  /** Where the server renderer reads the public API. Never called from the browser with credentials. */
  apiOrigin: string;
  /** The app, for "Create your free therapist profile". */
  appOrigin: string;
  /** Public R2 files (photos, preview images). Null until R2 is set up. */
  mediaOrigin: string | null;
  /** The support mailbox (Contact, and the Clinic plan's "Talk to us"). */
  contactEmail: string;
}

const trim = (v: string) => v.replace(/\/+$/, '');

export function profilesConfig(env: ProfilesEnv): ProfilesConfig {
  return {
    publicOrigin: trim(env.PROFILE_PUBLIC_URL || 'https://therapysts.com'),
    apiOrigin: trim(env.API_URL || 'https://api.therapysts.app'),
    appOrigin: trim(env.APP_URL || 'https://therapysts.app'),
    mediaOrigin: env.MEDIA_URL ? trim(env.MEDIA_URL) : null,
    contactEmail: `support@${(env.CONTACT_EMAIL_DOMAIN || 'therapysts.com').trim()}`,
  };
}

/**
 * True when the page is being served for the app's own host: the app Worker
 * hands its `/` and `/pricing` to the DeskSite entrypoint, so the Desk's
 * marketing lives on the app's domain and this site keeps to profiles.
 */
export function isDeskHost(url: URL, config: ProfilesConfig): boolean {
  return url.hostname === new URL(config.appOrigin).hostname;
}

/**
 * A4: the plans, their prices and the comparison all live on the Desk home now,
 * in its `#pricing` section. `/pricing` stays as a route so every old link,
 * bookmark and search result lands on the right place, but it only answers with
 * a 301 to here. Absolute, because a redirect's target has to be.
 */
export function pricingRedirect(config: ProfilesConfig): string {
  return `${config.appOrigin}/#pricing`;
}

/**
 * Where the site pages' links go. Each home page is served on both domains
 * (the Desk home also at therapysts.com/desk, the profiles home also at
 * therapysts.app/profiles), so moving between the two homes never leaves the
 * domain the visitor is on. The app's own pages (sign in, sign up, plans) and
 * the profile signup (/join) still live on one domain each.
 */
export interface SiteLinks {
  /** The page is being served for the app's own host. */
  onDesk: boolean;
  deskHome: string;
  profilesHome: string;
  /** A path on the app (therapysts.app), relative when already there. */
  app(path: string): string;
  /** A path on the profiles site (therapysts.com), relative when already there. */
  profiles(path: string): string;
}

export function siteLinks(url: URL, config: ProfilesConfig): SiteLinks {
  const onDesk = isDeskHost(url, config);
  return {
    onDesk,
    deskHome: onDesk ? '/' : '/desk',
    profilesHome: onDesk ? '/profiles' : '/',
    app: (path) => (onDesk ? path : `${config.appOrigin}${path}`),
    profiles: (path) => (onDesk ? `${config.publicOrigin}${path}` : path),
  };
}
