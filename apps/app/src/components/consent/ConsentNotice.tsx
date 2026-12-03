import { useEffect, useState } from 'react';
import { api } from '../../utils/apiClient';
import { LEGAL_URLS } from '../../utils/legal';

export type NoticeKey = 'staff' | 'client' | 'video_public';

export interface RenderedNotice {
  key: NoticeKey;
  version: string;
  heading: string;
  body: string;
  checkboxes: Array<{ type: string; label: string }>;
  footer: string | null;
  hash: string;
}

/** What the API takes with a signup, booking or form: the version shown and the boxes ticked. */
export interface GivenConsent {
  version: string;
  accepted: string[];
}

/** Loads the notice the API renders (with the practice's name), so the text shown is the text recorded. */
export function useConsentNotice(key: NoticeKey | null) {
  const [notice, setNotice] = useState<RenderedNotice | null>(null);
  const [error, setError] = useState<string | null>(null);
  // The API answers { off: true } for a notice that is switched off: nothing to agree to.
  const [off, setOff] = useState(false);
  useEffect(() => {
    if (!key) return;
    let live = true;
    api
      .get<RenderedNotice>(`/v1/consents/notice/${key}`)
      .then((n) => {
        if (!live) return;
        setNotice(isNotice(n) ? n : null);
        setOff(!!n && (n as { off?: boolean }).off === true);
      })
      .catch(() => live && setError('The consent notice could not be loaded. Refresh the page to try again.'));
    return () => {
      live = false;
    };
  }, [key]);
  return { notice, error, off };
}

function isNotice(n: unknown): n is RenderedNotice {
  return !!n && typeof (n as RenderedNotice).version === 'string' && Array.isArray((n as RenderedNotice).checkboxes);
}

/** Every box ticked: the form may be sent. */
export function consentComplete(notice: RenderedNotice | null, given: GivenConsent | null, only?: string[]) {
  if (!notice || !given || given.version !== notice.version) return false;
  return notice.checkboxes.filter((c) => !only || only.includes(c.type)).every((c) => given.accepted.includes(c.type));
}

/** "Privacy Policy" in a notice opens the policy in a new tab. */
function withPolicyLink(text: string) {
  const parts = text.split('Privacy Policy');
  return parts.flatMap((p, i) =>
    i === 0
      ? [p]
      : [
          <a key={i} href={LEGAL_URLS.privacy} target="_blank" rel="noopener noreferrer" className="font-bold text-[var(--desk-pine-600)] hover:underline">
            Privacy Policy
          </a>,
          p,
        ],
  );
}

/**
 * A consent notice with one unticked checkbox per consent: never pre-ticked,
 * never bundled. `only` limits the boxes to the consents still missing.
 */
export function ConsentNotice({
  notice,
  value,
  onChange,
  only,
  idPrefix = 'consent',
}: {
  notice: RenderedNotice;
  value: GivenConsent | null;
  onChange: (next: GivenConsent) => void;
  only?: string[];
  idPrefix?: string;
}) {
  const accepted = value && value.version === notice.version ? value.accepted : [];
  const toggle = (type: string, on: boolean) =>
    onChange({ version: notice.version, accepted: on ? [...new Set([...accepted, type])] : accepted.filter((t) => t !== type) });
  const boxes = notice.checkboxes.filter((c) => !only || only.includes(c.type));

  return (
    <section aria-labelledby={`${idPrefix}-heading`} className="rounded-[10px] border border-[var(--desk-pine-200)] bg-[var(--desk-surface,#fff)] p-4 text-[12.5px] leading-[1.55] text-[var(--desk-text-muted)]">
      <p>
        <strong id={`${idPrefix}-heading`} className="text-[var(--desk-text,#1b2b26)]">
          {notice.heading}
        </strong>{' '}
        {withPolicyLink(notice.body)}
      </p>
      <div className="mt-3 space-y-2.5">
        {boxes.map((c) => (
          <div key={c.type} className="flex items-start gap-2.5">
            <input
              type="checkbox"
              id={`${idPrefix}-${c.type}`}
              checked={accepted.includes(c.type)}
              onChange={(e) => toggle(c.type, e.target.checked)}
              className="mt-0.5 h-[18px] w-[18px] shrink-0 cursor-pointer rounded-[5px] border-[var(--desk-pine-200)] text-[var(--desk-pine-600)] focus:ring-[var(--desk-pine-600)]"
            />
            <label htmlFor={`${idPrefix}-${c.type}`} className="cursor-pointer text-[var(--desk-text,#1b2b26)]">
              {c.label}
            </label>
          </div>
        ))}
      </div>
      {notice.footer && <p className="mt-3">{notice.footer}</p>}
    </section>
  );
}

/**
 * The signed-in person's missing consents at this practice (a client before
 * booking or a form; staff after a notice changed). Null while loading.
 */
export function useMyConsents(enabled: boolean) {
  const [state, setState] = useState<{ missing: string[]; notice: RenderedNotice | null } | null>(null);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    let live = true;
    api
      .get<{ missing: string[]; notice: RenderedNotice | null }>('/v1/consents/mine')
      .then((r) => live && setState({ missing: Array.isArray(r?.missing) ? r.missing : [], notice: isNotice(r?.notice) ? r.notice : null }))
      .catch(() => live && setState({ missing: [], notice: null }));
    return () => {
      live = false;
    };
  }, [enabled, tick]);
  return { ...(state ?? { missing: [], notice: null }), loaded: state !== null, reload: () => setTick((t) => t + 1) };
}
