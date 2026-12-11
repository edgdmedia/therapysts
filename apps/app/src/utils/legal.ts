import { legalUrlsFor } from '@therapysts/shared';
import { PRODUCTION_MARKETING_ORIGIN } from '../config/domains';

/**
 * Where the legal documents are served. The paths and the rule that the
 * marketing site is the only copy live in @therapysts/shared; this is the
 * part that reads the build settings.
 */

function marketingBase(): string {
  const configured = import.meta.env.VITE_MARKETING_URL;
  if (configured) return String(configured).replace(/\/+$/, '');
  // The landing site runs on its own dev server; astro's default is 4321.
  return import.meta.env.DEV ? 'http://localhost:4321' : PRODUCTION_MARKETING_ORIGIN;
}

export const MARKETING_BASE_URL = marketingBase();

export const LEGAL_URLS = legalUrlsFor(MARKETING_BASE_URL);