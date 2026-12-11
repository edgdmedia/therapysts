import type { PublicTherapist as TeamTherapist } from '../booking/team';
import type { PublicService } from '../booking/useBookingData';

export type { TeamTherapist, PublicService };

export type HomeTenantInfo = {
  id: string;
  name: string;
  slug: string;
  shortName?: string | null;
  welcomeTitle?: string | null;
  welcomeMessage?: string | null;
  tagline?: string | null;
  category?: string | null;
  city?: string | null;
  address?: string | null;
  publicEmail?: string | null;
  publicPhone?: string | null;
  primaryColor?: string;
  secondaryColor?: string;
  logoUrl?: string | null;
  locations?: Array<{ name: string; city: string }>;
  formats?: Array<'ONLINE' | 'IN_PERSON'>;
  currency?: string | null;
  homeLayoutKey?: string | null;
  showReviewsOnHome?: boolean;
  homeHeroImageUrl?: string | null;
};

export type HomeTherapist = {
  profileId: string;
  firstName: string;
  lastName: string;
  displayName?: string | null;
  avatarUrl: string | null;
  specialty: string | null;
  credentials: string | null;
  yearsExperience: number | null;
  welcomeMessage: string | null;
  tagline: string | null;
  modalities: string[];
  languages: string[];
};

/** A slot may carry its therapist (`providerProfileId`); layouts only use that identity when present. */
export type HomeAvailability = { id: string; startsAt: string; endsAt: string; providerProfileId?: string };

export type HomeReviewItem = { id?: string; rating?: number | null; testimonial?: string | null; displayName?: string | null };

export type HomeReviewsPayload = { averageRating: number | null; count: number; reviews?: HomeReviewItem[] };

/** Everything every homepage layout needs: the same facts, arranged differently. */
export interface HomeProps {
  tenant: HomeTenantInfo | null;
  therapist: HomeTherapist | null;
  slots: HomeAvailability[];
  reviews: HomeReviewsPayload;
  hasAbout: boolean;
  interactive?: boolean;
  signedIn?: boolean;
  /** Clinic team (booking/team shape); the solo therapist is used when absent. */
  team?: TeamTherapist[];
  teamTherapists?: TeamTherapist[];
  therapists?: TeamTherapist[];
  services?: PublicService[];
  homeLayoutKey?: string | null;
  primaryColor: string;
  practiceName: string;
}

export type HomeComponent = (props: HomeProps) => React.ReactNode;
