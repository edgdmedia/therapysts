/**
 * @therapysts/shared: everything the web app, a mobile app and the API can
 * agree on, with no React, no DOM and no build-tool features. The package
 * compiles with `lib: ["ES2022"]`, so the compiler refuses anything that
 * would not run in React Native or Node.
 */

export * from './api/client';
export * from './config/domains';
export * from './lib/changelog';
export * from './lib/notificationUrl';
export * from './lib/version';
export * from './nav/rules';
export * from './utils/accounts';
export * from './utils/assessments';
export * from './utils/displayFormat';
export * from './utils/entitlements';
export * from './utils/homePath';
export * from './utils/initials';
export * from './utils/lastPractice';
export * from './utils/legal';
export * from './utils/returnTo';
export * from './utils/sessionStatus';

export interface TenantBrand {
  id: string;
  name: string;
  slug: string;
  customDomain?: string | null;
  logoUrl?: string | null;
  faviconUrl?: string | null;
  primaryColor: string;
  secondaryColor: string;
  currency: string;
  cancellationHours: number;
  welcomeTitle?: string | null;
  welcomeMessage?: string | null;
}

export interface TherapistProfile {
  profileId: string;
  tenantId: string;
  firstName?: string;
  lastName?: string;
  username?: string;
  email?: string;
  avatarUrl?: string;
  publicUsername?: string;
  specialty?: string;
  credentials?: string;
  yearsExperience?: number;
  welcomeMessage?: string;
  modalities?: string[];
  languages?: string[];
  isPublic: boolean;
  status: 'active' | 'inactive' | 'pending';
}

export interface ConsultServiceItem {
  id: string;
  title: string;
  description?: string;
  durationMinutes: number;
  priceKobo: number;
  isActive: boolean;
}

export interface AvailabilitySlot {
  id: string;
  providerProfileId: string;
  serviceId?: string;
  startsAt: string;
  endsAt: string;
  channel: string;
  isActive: boolean;
}

export interface CreateBookingDto {
  serviceId: string;
  availabilityId: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  notes?: string;
  discountCode?: string;
}

export interface BookingResult {
  id: string;
  status: string;
  serviceTitle: string;
  startsAt: string;
  videoRoomLink?: string;
  therapistName: string;
}

export * from './joinWindow';