/**
 * The four sample profiles shown in the home-page carousel (ITEM 3).
 * Olalekan Owonikoko is real; the other three are invented sample therapists.
 * The data lives here so the carousel and its tests use one source.
 */
export interface SampleProfile {
  /** Display name exactly as it appears on the card. */
  name: string;
  /** Professional kind label, e.g. "Counseling Therapist". */
  kind: string;
  /** City shown after the kind. */
  city: string;
  /** One-line bio under the card's kind. */
  line: string;
  /** Up to three specialty chips. */
  chips: string[];
  /** Path to the profile photo, or null to show initials instead. */
  photo: string | null;
  /** The same photo as WebP (1x, 2x srcset), when there is one. */
  webp?: string;
  /** Up to two initials shown when there is no photo. */
  initials: string;
}

export const SAMPLE_PROFILES: SampleProfile[] = [
  {
    name: 'Olalekan Owonikoko',
    kind: 'Counseling Therapist',
    city: 'Lagos',
    line: 'Creating space for healing, growth and clarity in a warm, non-judgmental setting.',
    chips: ['Anxiety', 'Relationships', 'Grief'],
    photo: '/home/olalekan-owonikoko.jpg',
    initials: 'OO',
  },
  {
    name: 'Dr. Folake Adeyemi',
    kind: 'Clinical Psychologist',
    city: 'Lagos',
    line: 'Helping adults through anxiety, burnout and big life changes.',
    chips: ['Anxiety', 'Burnout', 'Grief'],
    photo: '/home/portrait.jpg',
    webp: '/home/portrait-192.webp 1x, /home/portrait-384.webp 2x',
    initials: 'FA',
  },
  {
    name: 'Chidinma Okafor',
    kind: 'Psychotherapist',
    city: 'Abuja',
    line: 'Working with young adults navigating identity, career stress and relational challenges.',
    chips: ['Identity', 'Career', 'Relationships'],
    photo: null,
    initials: 'CO',
  },
  {
    name: 'Emeka Nwosu',
    kind: 'Trauma counsellor',
    city: 'Port Harcourt',
    line: 'Evidence-based support for trauma recovery and post-violence rehabilitation.',
    chips: ['Trauma', 'PTSD', 'Violence survivor support'],
    photo: null,
    initials: 'EN',
  },
];
