import { profilePath } from '../config/domains';
import { practiceBookingUrl } from './apiClient';

/** What the API says this practice should share (GET /v1/tenant/brand). */
export type PracticeShare = { kind: 'PROFILE'; handle: string } | { kind: 'PRACTICE' };

export interface ShareableBrand {
  slug?: string | null;
  customDomain?: string | null;
  customDomainStatus?: string | null;
  share?: PracticeShare;
}

/** The one link this practice gives clients: solo therapists share their profile, clinics their practice. */
export function shareLink(brand: ShareableBrand): string {
  if (brand.share?.kind === 'PROFILE') return profilePath(brand.share.handle);
  return practiceBookingUrl(brand.slug, brand.customDomain, brand.customDomainStatus);
}

/** Straight to choosing a time, always on the practice's own address. */
export function straightToBookingLink(brand: ShareableBrand): string {
  return `${practiceBookingUrl(brand.slug, brand.customDomain, brand.customDomainStatus)}/book`;
}
