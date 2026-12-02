import type { Slot } from './bookingSlots';
import { slotsForService } from './bookingSlots';
import type { PublicService } from './useBookingData';

/**
 * Clinic teams: who offers which service, and which times a client sees.
 * A service with `therapistIds: null` is offered by every therapist. The
 * server checks the same rule when booking; this only decides what to show.
 */

export type PublicTherapist = {
  profileId: string;
  displayName?: string | null;
  firstName?: string | null;
  lastName?: string | null;
  avatarUrl?: string | null;
  specialties?: string[];
  credentials?: string | null;
  headline?: string | null;
  about?: string | null;
  languages?: string[];
  modalities?: string[];
  publicUsername?: string | null;
  profileHandle?: string | null;
  serviceIds?: string[];
};

export const therapistName = (t: PublicTherapist) =>
  t.displayName?.trim() || `${t.firstName ?? ''} ${t.lastName ?? ''}`.trim() || 'Therapist';

export const initialsOf = (name: string) =>
  name.replace(/^(Dr|Mr|Mrs|Ms|Prof)\.?\s+/i, '').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('');

/** Does this therapist offer the service? */
export function offersService(service: Pick<PublicService, 'therapistIds'>, profileId: string | undefined): boolean {
  return !service.therapistIds || (profileId !== undefined && service.therapistIds.includes(profileId));
}

/** The service's times, from therapists who offer it, narrowed to one therapist when chosen. */
export function teamSlots(slots: Slot[], service: PublicService, therapistId: string | null): Slot[] {
  return slotsForService(slots, service.id).filter(
    (s) => offersService(service, s.providerProfileId) && (!therapistId || s.providerProfileId === therapistId),
  );
}

/** The therapists a client can choose between for this service: they offer it and have a time. */
export function teamFor(service: PublicService, therapists: PublicTherapist[], slots: Slot[]): PublicTherapist[] {
  const withTimes = new Set(teamSlots(slots, service, null).map((s) => s.providerProfileId));
  return therapists.filter((t) => offersService(service, t.profileId) && withTimes.has(t.profileId));
}

/** `?therapist=` names someone by their booking username or profile handle. */
export function findTherapist(therapists: PublicTherapist[], handle: string | null): PublicTherapist | null {
  const h = handle?.trim().toLowerCase();
  if (!h) return null;
  return therapists.find((t) => t.publicUsername?.toLowerCase() === h || t.profileHandle?.toLowerCase() === h) ?? null;
}
