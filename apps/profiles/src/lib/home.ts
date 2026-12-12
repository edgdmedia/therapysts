/*
 * The home pages' list content and the site's footer line (design adjustments
 * A3, A5, A6). They live here rather than inline in the components so the
 * rules that hold them together (a feature list capped at eight, one line per
 * feature, the credit line) are testable, and so the two homes cannot drift
 * apart from the copy their tests describe.
 *
 * Every Desk feature below is a shipped capability, checked against the code
 * it runs on before it was written here.
 */

export interface HomeFeature {
  /** The feature's name. */
  t: string;
  /** One line under it. */
  d: string;
  /** The job it does, which the Desk home groups features under. */
  g: (typeof DESK_FEATURE_GROUPS)[number];
}

/** The Desk home's feature groups, in page order. */
export const DESK_FEATURE_GROUPS = ['Get booked and paid', 'Run your sessions', 'Run the practice'] as const;

/** At most this many features on the Desk home (A6). */
export const MAX_DESK_FEATURES = 8;

/** The Desk home's footer credit (A5). */
export const FOOTER_CREDIT = '© Therapysts, by EDGD Media Digital Solutions Ltd';

/** The six things a profile page tells a client (ProfilesHome, A3). */
export const PROFILES_SHOWS = ['Who you help', 'Your training', 'How you work', 'Your fees', 'Languages', 'How to reach you'];

/** The four quiet assurances under the Desk hero (DeskHome, A3). */
export const DESK_TRUST = ['No card needed', 'Payments in naira', 'Encrypted session notes', 'PHQ-9 and GAD-7 scored'];

/** The eight things the Desk runs a practice on (DeskHome, A6). */
export const DESK_FEATURES: HomeFeature[] = [
  { g: 'Get booked and paid', t: 'Online booking', d: 'Your hours, services and fees. Clients pick a time straight from your profile.' },
  { g: 'Get booked and paid', t: 'Payments in naira', d: 'Paystack card payments on every plan, and bank transfer from Starter up.' },
  { g: 'Get booked and paid', t: 'Reminders', d: 'Emails, texts and push at the right time, on the channel each person actually reads.' },
  { g: 'Run your sessions', t: 'Video sessions', d: 'A secure session link with every booking, in our room or yours on Google Meet.' },
  { g: 'Run your sessions', t: 'Intake and consent', d: 'Forms clients fill before the first session, kept with their record.' },
  { g: 'Run your sessions', t: 'Notes and assessments', d: 'Encrypted session notes, with PHQ-9, GAD-7 and PCL-5 scored for you.' },
  { g: 'Run the practice', t: 'Hours log', d: 'Every session logged for supervision and training requirements.' },
  { g: 'Run the practice', t: 'Team and roles', d: 'Reception, therapists and admins, each seeing what their job needs and no more.' },
];
