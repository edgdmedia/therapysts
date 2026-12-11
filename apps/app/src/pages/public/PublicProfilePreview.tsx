import { useBrand, practiceHomeLayoutOf } from '@therapysts/ui';
import { HOMES, type HomeProps, type HomeTenantInfo, type HomeTherapist, type HomeAvailability, type HomeReviewsPayload, type TeamTherapist, type PublicService } from './home';

type PublicTenantInfo = HomeTenantInfo;
type PublicTherapist = HomeTherapist;
type PublicAvailability = HomeAvailability;
type PublicReviewsPayload = HomeReviewsPayload;

export interface PublicProfilePreviewProps {
  /** The tenant info (practice) */
  tenant: PublicTenantInfo | null;
  /** The therapist profile */
  therapist: PublicTherapist | null;
  /** Upcoming slots */
  slots: PublicAvailability[];
  /** Reviews */
  reviews: PublicReviewsPayload;
  /** Whether to show the "Learn More" button (has about content) */
  hasAbout: boolean;
  /** Whether buttons are interactive (real page) or disabled (preview) */
  interactive?: boolean;
  /** A client is signed in: the header leads to their sessions, not to Log in. */
  signedIn?: boolean;
  /** Clinic teams: everyone who can be booked, and what they offer. */
  team?: TeamTherapist[];
  /** The practice's bookable services, for the layouts that list sessions and fees. */
  services?: PublicService[];
  /** The practice's chosen homepage template; the tenant's own key wins when both are set. */
  homeLayoutKey?: string | null;
}

/**
 * The practice's homepage, in the template the practice chose (Settings →
 * Practice profile → Homepage). Every template shows the same facts, arranged
 * differently; Classic is today's page, unchanged, and the default.
 *
 * Takes all data as props instead of loading from the API, so the same
 * component serves the real page and the previews in Settings.
 */
export function PublicProfilePreview({
  tenant,
  therapist,
  slots,
  reviews,
  hasAbout,
  interactive = false,
  signedIn = false,
  team,
  services,
  homeLayoutKey,
}: PublicProfilePreviewProps) {
  const brand = useBrand();
  const primaryColor = tenant?.primaryColor || brand.primaryColor || '#0F3A53';
  const practiceName = tenant?.name || brand.name || 'Therapy Practice';

  // A sixth template is one entry in HOMES plus one component; nothing here changes.
  const Home = HOMES[practiceHomeLayoutOf(tenant?.homeLayoutKey ?? homeLayoutKey)];

  const props: HomeProps = {
    tenant,
    therapist,
    slots,
    reviews,
    hasAbout,
    interactive,
    signedIn,
    team,
    services,
    homeLayoutKey: tenant?.homeLayoutKey ?? homeLayoutKey ?? null,
    primaryColor,
    practiceName,
  };

  return <Home {...props} />;
}
