import { createHash } from 'crypto';
import { PROFILE_PUBLIC_ORIGIN } from '../../common/origins';

/** The policy's contact address: privacy@ on the profiles domain. */
const PRIVACY_EMAIL = `privacy@${new URL(PROFILE_PUBLIC_ORIGIN).hostname}`;

/**
 * The consent notices people see, word for word, by version. The text shown is
 * the text recorded: the API renders a notice (with the practice's name), the
 * page shows exactly that, and the consent row stores its version and the
 * SHA-256 of the rendered text.
 *
 * To change a notice, add a new version below and point CURRENT at it; never
 * edit a published one. Set requiresReconsent when people who agreed to the
 * old text must be asked again.
 *
 * Source: privacy policy doc, "Consent notice drafts", 2026-12-01.
 */

/**
 * Staff "Where your data is stored" consent: switched off for now. Signup and
 * invites neither show nor require it; the Privacy Policy still says where
 * data is kept. Consents already given stay on record. Set true to bring it back.
 */
export const STAFF_TRANSFER_CONSENT = false;

export const CONSENT_TYPES = ['transfer_staff', 'health_client', 'transfer_client', 'video_public_client'] as const;
export type ConsentType = (typeof CONSENT_TYPES)[number];

/** One screen of consent: who sees it and which consents it collects. */
export type NoticeKey = 'staff' | 'client' | 'video_public';

interface NoticeVersion {
  version: string;
  publishedAt: string;
  requiresReconsent: boolean;
  heading: string;
  /** `{practice}` is replaced with the practice's name, `{privacyEmail}` with the policy's contact address. */
  body: string;
  /** One unticked checkbox per consent type, in this order. */
  checkboxes: Partial<Record<ConsentType, string>>;
  footer?: string;
}

const NOTICES: Record<NoticeKey, NoticeVersion[]> = {
  staff: [
    {
      version: '2026-12-01',
      publishedAt: '2026-12-01',
      requiresReconsent: false,
      heading: 'Where your data is stored.',
      body:
        'Therapysts stores your account data on servers in Germany and uses service providers in the European Union, the United States and other countries to run the service (listed in section 5 of our Privacy Policy). Nigeria\'s data protection regulator has not yet confirmed that these countries\' laws protect data to the same standard as Nigerian law. Each provider is bound by a contract that protects your data, but you may find it harder to enforce your rights abroad, and foreign authorities may be able to request access under their own laws.',
      checkboxes: {
        transfer_staff:
          'I consent to my personal data being transferred outside Nigeria as described above. I can withdraw this consent by emailing {privacyEmail}.',
      },
    },
  ],
  client: [
    {
      version: '2026-12-01',
      publishedAt: '2026-12-01',
      requiresReconsent: false,
      heading: 'Your information and where it is kept.',
      body:
        '{practice} uses Therapysts to manage bookings and records. Your details, and any health information you or your therapist record, such as intake answers, assessment scores and session notes, are stored on servers in Germany. Some details are handled by providers in other countries, including the United States, for email, payments and video calls. Nigeria\'s data protection regulator has not yet confirmed that these countries protect data to the same standard as Nigerian law. Each provider is bound by a contract that protects your data, but your rights may be harder to enforce abroad.',
      checkboxes: {
        health_client: 'I consent to {practice} recording health information about me to provide my care.',
        transfer_client: 'I consent to my information being stored and processed outside Nigeria as described above.',
      },
      footer:
        'You can withdraw consent at any time by contacting {practice}. Clinical records may still need to be kept for the period required by professional rules.',
    },
  ],
  // Draft, not yet in the policy doc: for counsel to confirm.
  video_public: [
    {
      version: '2026-12-01',
      publishedAt: '2026-12-01',
      requiresReconsent: false,
      heading: 'Backup video service.',
      body:
        'If {practice}\'s usual video service is unavailable, your session may move to meet.jit.si, a free public video service run by 8x8 in the United States. Therapysts has no data protection agreement with 8x8 for this service. Your video, audio and the room link pass through it for the length of the call.',
      checkboxes: {
        video_public_client: 'I consent to {practice} using meet.jit.si for my session if its usual video service is unavailable.',
      },
      footer: 'You can withdraw this consent at any time by contacting {practice}.',
    },
  ],
};

/** Which notice collects each consent type. */
export const NOTICE_FOR: Record<ConsentType, NoticeKey> = {
  transfer_staff: 'staff',
  health_client: 'client',
  transfer_client: 'client',
  video_public_client: 'video_public',
};

export interface RenderedNotice {
  key: NoticeKey;
  version: string;
  heading: string;
  body: string;
  checkboxes: Array<{ type: ConsentType; label: string }>;
  footer: string | null;
  /** SHA-256 of the exact text above. */
  hash: string;
}

function find(key: NoticeKey, version?: string): NoticeVersion | undefined {
  const all = NOTICES[key];
  return version ? all.find((n) => n.version === version) : all[all.length - 1];
}

export function renderNotice(key: NoticeKey, practiceName: string | null, version?: string): RenderedNotice | null {
  const n = find(key, version);
  if (!n) return null;
  const fill = (s: string) => s.split('{practice}').join(practiceName?.trim() || 'Your practice').split('{privacyEmail}').join(PRIVACY_EMAIL);
  const checkboxes = (Object.entries(n.checkboxes) as Array<[ConsentType, string]>).map(([type, label]) => ({ type, label: fill(label) }));
  const heading = fill(n.heading);
  const body = fill(n.body);
  const footer = n.footer ? fill(n.footer) : null;
  const text = [heading, body, ...checkboxes.map((c) => c.label), footer ?? ''].join('\n');
  return { key, version: n.version, heading, body, checkboxes, footer, hash: createHash('sha256').update(text).digest('hex') };
}

export function currentVersion(key: NoticeKey): string {
  return find(key)!.version;
}

/** `transfer_staff@2026-12-01` */
export function versionLabel(type: ConsentType, version: string): string {
  return `${type}@${version}`;
}

/**
 * The oldest notice version a consent of this type can have been given under
 * and still count: the latest version marked requiresReconsent, else the first.
 */
export function oldestValidVersion(type: ConsentType): string {
  const all = NOTICES[NOTICE_FOR[type]];
  const gate = [...all].reverse().find((n) => n.requiresReconsent);
  return (gate ?? all[0]).version;
}

const PUBLISHED = { ...NOTICES };

/** For tests: swap in other notices, and put the published ones back. */
export function __setNoticesForTest(key: NoticeKey, versions: NoticeVersion[]) {
  NOTICES[key] = versions;
}
export function __resetNoticesForTest() {
  Object.assign(NOTICES, PUBLISHED);
}
