import { newAccountEntitlements, PROFILE_ENTITLEMENTS, TIERS, TIER_NAMES, isPremium, type Tier } from '../entitlements/entitlements';
import { SUBSCRIPTION_PLANS, formatNaira, isSubscriptionTier } from './subscription-plans';

/** A published assessment, as the pricing page needs it. */
export interface PlanInstrument {
  shortName: string;
  access: string;
}

/**
 * The plans as the public pricing page shows them: name, monthly price and
 * what each includes. Built from the same tables that set the Paystack charge
 * (subscription-plans.ts) and enforce the limits (entitlements.ts), so the
 * page can never promise something different from what a practice gets.
 *
 * Free is the profile on its own: Desk starts at Starter. Practices that had
 * Desk free before it became paid keep it, but the page offers what a new
 * account gets.
 */
export function publicPlans(instruments: PlanInstrument[]) {
  const free = instruments.filter((i) => !isPremium(i.access)).map((i) => i.shortName);
  const premium = instruments.filter((i) => isPremium(i.access)).map((i) => i.shortName);
  return TIERS.map((tier: Tier) => {
    const paid = isSubscriptionTier(tier) ? SUBSCRIPTION_PLANS[tier] : null;
    const practice = newAccountEntitlements(tier);
    const premiumCount = practice.premiumAssessments === null ? premium.length : Math.min(practice.premiumAssessments, premium.length);
    return {
      tier,
      name: TIER_NAMES[tier],
      monthlyKobo: paid?.amountKobo ?? 0,
      monthlyPrice: paid ? formatNaira(paid.amountKobo) : '₦0',
      /** Desk: bookings, clients, calendar, notes and payments. */
      desk: practice.desk,
      monthlyBookingLimit: practice.desk ? practice.monthlyBookingLimit : 0,
      platformFeePercent: practice.platformFeeBps / 100,
      bankTransferPayments: practice.desk && practice.bankTransferPayments,
      customDomain: practice.customDomain,
      staffRoles: practice.staffInviteRoles,
      googleCalendarSync: practice.desk && practice.googleCalendarSync,
      /** Receipts and PDFs without the Therapysts mark. */
      unbrandedDocuments: practice.desk && practice.unbrandedDocuments,
      profilePdf: PROFILE_ENTITLEMENTS[tier].downloadablePdf,
      introVideo: PROFILE_ENTITLEMENTS[tier].introVideo,
      customBrandColor: PROFILE_ENTITLEMENTS[tier].customBrandColor,
      /** The free assessments, by short name (PHQ-9, GAD-7, …): on every plan with Desk. */
      assessments: practice.desk ? free : [],
      /** How many premium assessments the plan may use, and how many there are. */
      premiumAssessments: practice.desk ? premiumCount : 0,
      premiumAssessmentsAll: practice.desk && practice.premiumAssessments === null,
    };
  });
}
