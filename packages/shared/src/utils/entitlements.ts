/**
 * The practice's plan and what it includes. Mirrors
 * apps/api/src/modules/entitlements/entitlements.ts. The API decides; this
 * only shows it. The hooks that load it (useEntitlements,
 * useProfileEntitlements) stay in the web app, which owns the request.
 */

export type Tier = 'FREE' | 'STARTER' | 'PRO' | 'CLINIC';

export type PracticeEntitlements = {
  monthlyBookingLimit: number | null;
  platformFeeBps: number;
  bankTransferPayments: boolean;
  customDomain: boolean;
  staffInviteRoles: Array<'ADMIN' | 'RECEPTIONIST' | 'THERAPIST'>;
  /** Taking bookings. False on the free plan unless the practice had Desk free before it became paid. */
  desk: boolean;
  /** Premium assessments the practice may switch on; null = all. */
  premiumAssessments: number | null;
  googleCalendarSync: boolean;
};

/** Gated features the app tags in navigation and settings. */
export type GatedFeature = 'bankTransferPayments' | 'customDomain' | 'googleCalendarSync' | 'staff' | 'therapists';

export type EntitlementSummary = {
  tier: Tier;
  tierName: string;
  /** The next plan up (free → Starter → Pro → Clinic); upgrade prompts point here, never further. */
  upgradeTo: Tier | null;
  upgradeToName: string | null;
  entitlements: PracticeEntitlements;
  /** The cheapest plan that includes each gated feature. */
  requiredTiers: Record<GatedFeature, Tier>;
  usage: { bookingsThisMonth: number | null; bookingLimitReached: boolean };
};

export const TIER_NAMES: Record<Tier, string> = { FREE: 'Free', STARTER: 'Starter', PRO: 'Pro', CLINIC: 'Clinic' };

/** "5%" from basis points. */
export function formatFee(bps: number): string {
  return `${(bps / 100).toLocaleString('en-NG', { maximumFractionDigits: 2 })}%`;
}

/** Whether the practice's plan includes a gated feature, read from the entitlements (never from plan names). */
export function includesFeature(summary: EntitlementSummary, feature: GatedFeature): boolean {
  const e = summary.entitlements;
  if (feature === 'staff') return e.staffInviteRoles.length > 0;
  if (feature === 'therapists') return e.staffInviteRoles.includes('THERAPIST');
  return e[feature];
}

/** What a person's profile can do (API: GET /v1/me/profile-entitlements). Mirrors the API's ProfileEntitlements. */
export type ProfileEntitlements = { downloadablePdf: boolean; introVideo: boolean; customBrandColor: boolean };

/** The cheapest plan that includes each profile feature. Mirrors PROFILE_ENTITLEMENTS in the API. */
export const PROFILE_FEATURE_TIERS: Record<keyof ProfileEntitlements, Tier> = {
  downloadablePdf: 'STARTER',
  introVideo: 'STARTER',
  customBrandColor: 'STARTER',
};