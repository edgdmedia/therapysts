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

/** The chooser's "Any available therapist", for a service that allows it. */
export const ANY_THERAPIST = 'any';

/**
 * "Any available therapist": one time per start, offering every format some
 * free therapist offers then. The id names the start, not a therapist's time:
 * the practice assigns who when booking (see `anyTimeId`).
 */
export function anyTherapistSlots(slots: Slot[]): Slot[] {
  const byStart = new Map<string, Slot>();
  const mixedRooms = new Set<string>();
  for (const s of slots) {
    const seen = byStart.get(s.startsAt);
    const formats = s.formats ?? (s.channel === 'IN_PERSON' ? ['IN_PERSON' as const] : ['ONLINE' as const]);
    if (!seen) {
      byStart.set(s.startsAt, { ...s, id: `any-${s.startsAt}`, providerProfileId: undefined, therapistName: 'Any available therapist', therapistTitle: null, avatarUrl: null, formats });
      continue;
    }
    seen.formats = (['ONLINE', 'IN_PERSON'] as const).filter((f) => seen.formats!.includes(f) || formats.includes(f));
    // Different rooms at the same time: the place comes with whoever is assigned.
    if (s.location && !mixedRooms.has(s.startsAt)) {
      if (!seen.location) seen.location = s.location;
      else if (seen.location.name !== s.location.name) {
        seen.location = null;
        mixedRooms.add(s.startsAt);
      }
    }
  }
  return [...byStart.values()];
}

/** A real time behind an "any" time, for the booking request; null once all are taken. */
export function anyTimeId(slots: Slot[], merged: Pick<Slot, 'startsAt'>): string | null {
  return slots.find((s) => s.startsAt === merged.startsAt)?.id ?? null;
}
