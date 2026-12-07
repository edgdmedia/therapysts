import type { ProfilesConfig } from './config';

/** One plan, as GET /v1/billing/public-plans returns it (apps/api public-plans.ts). */
export interface Plan {
  tier: 'FREE' | 'STARTER' | 'PRO' | 'CLINIC';
  name: string;
  monthlyKobo: number;
  monthlyPrice: string;
  /** Desk: bookings, clients, calendar, notes and payments. False on Free: the profile alone. */
  desk?: boolean;
  monthlyBookingLimit: number | null;
  platformFeePercent: number;
  bankTransferPayments: boolean;
  customDomain: boolean;
  staffRoles: string[];
  googleCalendarSync: boolean;
  /** Documents under the practice's name alone. Older API answers leave it out. */
  unbrandedDocuments?: boolean;
  profilePdf: boolean;
  introVideo?: boolean;
  customBrandColor?: boolean;
  /** The free assessments the plan includes (PHQ-9, GAD-7, …). */
  assessments?: string[];
  /** How many premium assessments the plan may use, and whether that is all of them. */
  premiumAssessments?: number;
  premiumAssessmentsAll?: boolean;
}

/** Older API answers carry no `desk`: every plan had it then. */
const hasDesk = (plan: Plan) => plan.desk !== false;

/** "2 premium assessments", "every premium assessment", or nothing. */
function premiumLine(plan: Plan): string | null {
  if (!plan.premiumAssessments) return null;
  if (plan.premiumAssessmentsAll) return 'Every premium assessment';
  return `${plan.premiumAssessments} premium assessment${plan.premiumAssessments === 1 ? '' : 's'}`;
}

/** The plans from the API: the same tables that set the charge and the limits. No credentials are sent. */
export async function fetchPlans(config: ProfilesConfig, fetchImpl: typeof fetch = fetch): Promise<Plan[]> {
  const res = await fetchImpl(`${config.apiOrigin}/v1/billing/public-plans`, { headers: { accept: 'application/json' }, redirect: 'manual' });
  if (!res.ok) throw new Error(`Plans API answered ${res.status}`);
  const plans = (await res.json()) as Plan[];
  if (!Array.isArray(plans) || plans.length === 0) throw new Error('Plans API returned no plans');
  return plans;
}

const join = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);

/** What each plan includes, in plain words, from its entitlements. */
export function planFeatures(plan: Plan): string[] {
  if (!hasDesk(plan)) {
    return ['Professional profile, link and QR code', 'Your contact and booking links', 'Try Desk free for 14 days'];
  }
  const roles = plan.staffRoles.map((r) => r.toLowerCase());
  const premium = premiumLine(plan);
  const staff = roles.filter((r) => r !== 'therapist').map((r) => (r === 'receptionist' ? 'reception' : r));
  return [
    'Professional profile, link and QR code',
    plan.monthlyBookingLimit === null ? 'Unlimited bookings' : `Up to ${plan.monthlyBookingLimit} bookings a month`,
    plan.platformFeePercent > 0 ? `Paystack payments (${plan.platformFeePercent}% platform fee)` : '0% platform fee',
    ...(plan.bankTransferPayments ? ['Bank transfer payments'] : []),
    ...(plan.googleCalendarSync ? ['Bookings in your Google Calendar'] : []),
    ...(plan.profilePdf && plan.introVideo ? ['Profile PDF and intro video'] : plan.profilePdf ? ['Profile PDF'] : []),
    ...(plan.customBrandColor ? ['Your own brand colour'] : []),
    ...(plan.customDomain ? ['Your own domain'] : []),
    `Notes, intake${plan.assessments?.length ? `, ${join(plan.assessments)}` : ''}`,
    ...(premium ? [premium] : []),
    ...(staff.length ? [`${join(staff.map((r, i) => (i === 0 ? r[0].toUpperCase() + r.slice(1) : r)))} staff`] : []),
    ...(roles.includes('therapist') ? ['Therapist logins, each with their own bookings, hours and calendar'] : []),
    ...(plan.unbrandedDocuments ? ["Documents under your practice's name alone"] : []),
  ];
}

/**
 * The home page's plan cards: the first plan lists everything; each plan
 * after it says "Everything in <the one before>" and only what it adds.
 * All from the plans' own data, so the cards follow any change to a plan.
 */
export function planHighlights(plans: Plan[]): string[][] {
  return plans.map((plan, i) => {
    const mine = planFeatures(plan);
    if (i === 0) return mine;
    const before = planFeatures(plans[i - 1]);
    // Assessments: name only the ones this plan adds.
    const added = (plan.assessments ?? []).filter((a) => !(plans[i - 1].assessments ?? []).includes(a));
    const extra = mine.filter((f) => !before.includes(f) && !f.startsWith('Notes, intake'));
    return [`Everything in ${plans[i - 1].name}`, ...extra, ...(added.length ? [join(added)] : [])];
  });
}

/** One line under the plan name. */
export const PLAN_BLURBS: Record<Plan['tier'], string> = {
  FREE: 'Your profile and your links, free for good.',
  STARTER: 'Desk for one therapist. Free for 14 days.',
  PRO: 'For a full, established practice.',
  CLINIC: 'For a team of therapists, under your own name.',
};

/* ── The comparison table (design adjustment A4) ─────────────────────────── */

/**
 * One cell: a value from the plan's own entitlements, a feature it has, or a
 * feature it hasn't. Nothing here is a price or a limit written into the page.
 */
export type CompareCell = { kind: 'value'; text: string } | { kind: 'included' } | { kind: 'absent' };

export interface CompareRow {
  /** The row's heading, read as the row header (`<th scope="row">`). */
  label: string;
  /** One cell per plan, in the plans' own order. */
  cells: CompareCell[];
}

/** What a screen reader hears for a tick, and for a dash. */
export const COMPARE_INCLUDED = 'Included';
export const COMPARE_NOT_INCLUDED = 'Not included';

const ROLE_NAMES: Record<string, string> = { THERAPIST: 'Therapist', RECEPTIONIST: 'Reception', ADMIN: 'Admin' };

const roleLabel = (role: string) => ROLE_NAMES[String(role).toUpperCase()] ?? String(role).toLowerCase();

/**
 * The Desk home's plan comparison: one row per capability, one column per plan.
 * A row is left out when no plan declares the field at all, so a table follows
 * the API rather than the page remembering a feature that was never there.
 */
export function planComparison(plans: Plan[]): CompareRow[] {
  const value = (text: string): CompareCell => ({ kind: 'value', text });
  const flag = (on: boolean): CompareCell => (on ? { kind: 'included' } : { kind: 'absent' });
  /** Rows whose field no plan sends are dropped, not filled with dashes. */
  const declared = (read: (p: Plan) => unknown) => plans.some((p) => read(p) !== undefined);

  const rows: CompareRow[] = [
    { label: 'Monthly price', cells: plans.map((p) => value(p.monthlyPrice)) },
    { label: 'Profile, link and QR code', cells: plans.map(() => ({ kind: 'included' })) },
    { label: 'Desk: bookings, clients and notes', cells: plans.map((p) => flag(hasDesk(p))) },
    {
      label: 'Bookings a month',
      cells: plans.map((p) => (!hasDesk(p) ? { kind: 'absent' } : value(p.monthlyBookingLimit === null ? 'Unlimited' : String(p.monthlyBookingLimit)))),
    },
    { label: 'Platform fee on payments', cells: plans.map((p) => (!hasDesk(p) ? { kind: 'absent' } : value(`${p.platformFeePercent}%`))) },
    { label: 'Paystack card payments', cells: plans.map((p) => flag(hasDesk(p))) },
    { label: 'Bank transfer payments', cells: plans.map((p) => flag(p.bankTransferPayments)) },
    { label: 'Bookings in your Google Calendar', cells: plans.map((p) => flag(p.googleCalendarSync)) },
    { label: 'Profile PDF', cells: plans.map((p) => flag(p.profilePdf)) },
    { label: 'Staff and roles', cells: plans.map((p) => (p.staffRoles.length ? value(join(p.staffRoles.map(roleLabel))) : { kind: 'absent' })) },
    { label: 'Scored assessments', cells: plans.map((p) => (p.assessments?.length ? value(join(p.assessments)) : { kind: 'absent' })) },
  ];
  if (declared((p) => p.premiumAssessments)) {
    rows.push({
      label: 'Premium assessments',
      cells: plans.map((p) => (p.premiumAssessmentsAll ? value('All') : p.premiumAssessments ? value(String(p.premiumAssessments)) : { kind: 'absent' })),
    });
  }
  if (declared((p) => p.introVideo)) rows.push({ label: 'Intro video', cells: plans.map((p) => flag(p.introVideo === true)) });
  if (declared((p) => p.customBrandColor)) rows.push({ label: 'Your own brand colour', cells: plans.map((p) => flag(p.customBrandColor === true)) });
  if (declared((p) => p.unbrandedDocuments)) rows.push({ label: 'Documents without Therapysts branding', cells: plans.map((p) => flag(p.unbrandedDocuments === true)) });
  if (declared((p) => p.customDomain)) rows.push({ label: 'Your own domain', cells: plans.map((p) => flag(p.customDomain)) });
  return rows;
}
