import { useCallback, useEffect, useState } from 'react';
import { api, apiRequest } from '../../../utils/apiClient';
import type { Slot } from './bookingSlots';
import type { PublicTherapist } from './team';

export type PublicPractice = {
  id: string;
  name: string;
  logoUrl?: string | null;
  primaryColor?: string | null;
  secondaryColor?: string | null;
  publicEmail?: string | null;
  publicPhone?: string | null;
  address?: string | null;
  city?: string | null;
  cancellationHours?: number | null;
  locations?: Array<{ name: string; city: string }>;
  formats?: Array<'ONLINE' | 'IN_PERSON'>;
};

export type PublicService = { id: string; title: string; /** Clinic teams: who offers it; null = everyone. */ therapistIds?: string[] | null; /** Clients may choose "any available therapist". */ anyTherapist?: boolean; description?: string | null; durationMinutes: number; priceKobo: string; formats?: Array<{ format: 'ONLINE' | 'IN_PERSON'; priceKobo: string; isActive: boolean }> };
export type Reviews = { averageRating: number | null; count: number };

type Status = 'loading' | 'ready' | 'error';

export interface BookingData {
  status: Status;
  practice: PublicPractice | null;
  services: PublicService[];
  slots: Slot[];
  /** The practice's bookable therapists (clinic teams). */
  therapists: PublicTherapist[];
  reviews: Reviews;
  bankTransfer: boolean;
  /** The practice has a working payout account, so clients can pay by card. */
  online: boolean;
  /** The practice has used this month's bookings on its plan: show "Fully booked", not the wizard. */
  fullyBooked: boolean;
  /** False on the free plan without Desk: the page says so instead of offering times. */
  takingBookings: boolean;
  /** Fetches the times again, e.g. before moving on from step 2 or before paying. */
  reloadSlots: () => Promise<Slot[]>;
}

/**
 * Everything the booking wizard shows, for the practice at `slug`.
 * `previewSlug` renders a practice from outside its own host (the preview in
 * Brand settings), where public endpoints need the practice named in a header.
 */
export function useBookingData(slug: string, previewSlug?: string): BookingData {
  const [status, setStatus] = useState<Status>('loading');
  const [practice, setPractice] = useState<PublicPractice | null>(null);
  const [services, setServices] = useState<PublicService[]>([]);
  const [slots, setSlots] = useState<Slot[]>([]);
  const [therapists, setTherapists] = useState<PublicTherapist[]>([]);
  const [reviews, setReviews] = useState<Reviews>({ averageRating: null, count: 0 });
  const [bankTransfer, setBankTransfer] = useState(false);
  const [online, setOnline] = useState(true);
  const [fullyBooked, setFullyBooked] = useState(false);
  const [takingBookings, setTakingBookings] = useState(true);

  const get = useCallback(
    <T,>(path: string) =>
      previewSlug ? apiRequest<T>(path, { method: 'GET', headers: { 'X-Tenant-Slug': previewSlug } }) : api.get<T>(path),
    [previewSlug],
  );

  useEffect(() => {
    let cancelled = false;
    setStatus('loading');
    Promise.all([
      api.get<PublicPractice>(`/v1/tenant/public/info/${slug}`),
      get<PublicService[]>('/v1/consult/public/services'),
      get<Slot[]>('/v1/consult/public/availability'),
      get<Reviews>('/v1/intake/public/reviews').catch(() => ({ averageRating: null, count: 0 })),
      get<PublicTherapist[]>('/v1/consult/public/therapists').catch(() => [] as PublicTherapist[]),
      get<{ online?: boolean; bankTransfer?: boolean; fullyBookedThisMonth?: boolean; takingBookings?: boolean }>('/v1/consult/public/payment-options').catch(() => ({
        // Unknown: offer card and let the API refuse if the practice cannot take it.
        online: true,
        bankTransfer: false,
        fullyBookedThisMonth: false,
        takingBookings: true,
      })),
    ])
      .then(([p, s, a, r, team, options]) => {
        if (cancelled) return;
        setPractice(p);
        setServices(s ?? []);
        setSlots(a ?? []);
        setTherapists(Array.isArray(team) ? team : []);
        setReviews({ averageRating: r?.averageRating ?? null, count: r?.count ?? 0 });
        setBankTransfer(Boolean(options?.bankTransfer));
        setOnline(options?.online !== false);
        setFullyBooked(Boolean(options?.fullyBookedThisMonth));
        setTakingBookings(options?.takingBookings !== false);
        setStatus('ready');
      })
      .catch(() => {
        if (!cancelled) setStatus('error');
      });
    return () => {
      cancelled = true;
    };
  }, [slug, get]);

  const reloadSlots = useCallback(async () => {
    const fresh = (await get<Slot[]>('/v1/consult/public/availability')) ?? [];
    setSlots(fresh);
    return fresh;
  }, [get]);

  return { status, practice, services, slots, therapists, reviews, bankTransfer, online, fullyBooked, takingBookings, reloadSlots };
}
