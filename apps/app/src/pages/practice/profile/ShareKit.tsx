import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Button, Card, Input, useToast } from '@therapysts/ui';
import { profilePath } from '../../../config/domains';
import { ENTITLEMENT_REQUIRED_EVENT, api, apiDownload } from '../../../utils/apiClient';
import {PROFILE_FEATURE_TIERS} from '@therapysts/shared';
import {useProfileEntitlements} from '../../../utils/entitlements';
import { KIND_LABELS, profileApi, type OwnProfile } from './profileApi';
import { emailSignature, type EmailSignatureTemplate } from './emailSignature';

/**
 * The Share tab (§6.10): the public link, WhatsApp share, QR download, the
 * one-page PDF (paid plans) and an email signature with three templates.
 *
 * Every address comes from profilePath(handle) or the API's own share
 * endpoints. There is no handle or id in any request, so a practitioner can
 * only ever get their own QR and PDF.
 */
export function ShareKit() {
  const [profile, setProfile] = useState<OwnProfile | null | undefined>(undefined);
  const [copied, setCopied] = useState<'link' | 'signature' | null>(null);
  const [downloading, setDownloading] = useState<string | null>(null);
  const [sigTemplate, setSigTemplate] = useState<EmailSignatureTemplate>('classic');
  const [instrTab, setInstrTab] = useState<'gmail' | 'outlook' | 'apple' | 'yahoo'>('gmail');
  const entitlements = useProfileEntitlements();
  const toast = useToast();

  useEffect(() => {
    let cancelled = false;
    profileApi
      .getOwn()
      .then((p) => {
        if (cancelled) return;
        setProfile(p);
      })
      .catch(() => !cancelled && setProfile(null));
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(null), 2500);
    return () => clearTimeout(timer);
  }, [copied]);

  const url = profile ? profilePath(profile.handle) : '';

  const currentSignature = useMemo(
    () =>
      profile
        ? emailSignature(sigTemplate, {
            name: profile.displayName,
            kindLabel: KIND_LABELS[profile.kind],
            url,
            // The public R2 address: an email can only show an image it can fetch.
            photoUrl: profile.photoUrl,
            credentialsText: profile.credentialsText,
            specialties: [
              ...(profile.taxonomy ?? [])
                .filter((t) => t.term.kind === 'SPECIALTY')
                .sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary))
                .map((t) => t.term.label),
              ...(profile.otherSpecialties?.split(',').map((s) => s.trim()).filter(Boolean) ?? []),
            ],
            contactEmail: profile.contactEmailPublic,
            brandColor: profile.brandColor,
          })
        : '',
    [profile, sigTemplate, url],
  );

  if (profile === undefined) {
    return <p className="text-[13px] text-[var(--desk-text-muted)]">Loading your share kit…</p>;
  }
  if (profile === null) {
    return (
      <Card padding="lg">
        <p className="text-[14px] text-[var(--desk-text-body)]">
          Start your public profile first — the share kit builds every link from it.
        </p>
      </Card>
    );
  }

  const published = profile.status === 'PUBLISHED';
  const message = `I now have a profile on Therapysts where you can learn about my work and get in touch: ${url}`;
  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(message)}`;

  const copy = async (text: string, which: 'link' | 'signature') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(which);
    } catch {
      toast.error('Could not copy. Select the text and copy it by hand.');
    }
  };

  /** Copy rich HTML via ClipboardItem with a text/plain fallback. */
  const copySignature = async () => {
    const text = currentSignature;
    try {
      if (
        typeof ClipboardItem !== 'undefined' &&
        typeof navigator.clipboard?.write === 'function'
      ) {
        await navigator.clipboard.write([
          new ClipboardItem({
            'text/html': new Blob([text], { type: 'text/html' }),
            'text/plain': new Blob([text], { type: 'text/plain' }),
          }),
        ]);
      } else {
        await navigator.clipboard.writeText(text);
      }
      setCopied('signature');
    } catch {
      toast.error('Could not copy. Select the signature and copy it by hand.');
    }
  };

  /**
   * Downloads through the app's API client, which sends the session cookie and
   * saves the blob; the URL is never built by hand. A failed download says so
   * instead of leaving an unhandled rejection.
   */
  const download = async (key: string, path: string, filename: string) => {
    setDownloading(key);
    try {
      await apiDownload(path, filename);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'The download did not start. Please try again.');
    } finally {
      setDownloading(null);
    }
  };

  const TEMPLATE_LABELS: Record<EmailSignatureTemplate, string> = {
    classic: 'Classic with photo',
    compact: 'Compact',
    'brand-bar': 'Brand bar',
  };

  return (
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
      <Card padding="lg" className="xl:col-span-2">
        <h2 className="text-[15px] font-bold text-[var(--desk-text)]">Your profile link</h2>
        {!published && (
          <p className="mt-1 text-[13px] text-[var(--desk-pending)]">The link works once your profile is published.</p>
        )}
        <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1">
            <Input label="Your profile link" readOnly value={url} onFocus={(e: any) => e.target.select()} />
          </div>
          <div className="flex gap-2">
            <Button variant="secondary" onClick={() => void copy(url, 'link')}>
              {copied === 'link' ? 'Link copied' : 'Copy link'}
            </Button>
            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-[44px] items-center justify-center rounded-[12px] bg-[#25D366] px-4 text-[13px] font-bold text-[#0B2E13]"
            >
              Share on WhatsApp
            </a>
          </div>
        </div>
        <p className="mt-3 text-[12.5px] text-[var(--desk-text-muted)]">
          <span className="font-semibold text-[var(--desk-text-body)]">Instagram bio tip:</span> paste this link into your
          Instagram bio so people can find your profile from your posts.
        </p>
      </Card>

      <Card padding="lg">
        <h2 className="text-[15px] font-bold text-[var(--desk-text)]">QR code</h2>
        <p className="mt-1 text-[13px] text-[var(--desk-text-body)]">
          Put it on a business card, a flyer or a slide. It points at your profile. The QR is generated when you download it, from your current profile link — it is not stored or created in advance.
          {!published && ' Download it once your profile is published so printed copies point to a live page.'}
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button
            variant="secondary"
            disabled={downloading !== null}
            onClick={() =>
              void download('qr-png', `/v1/practitioner-profile/me/share/qr?format=png`, `${profile.handle}-qr.png`)
            }
          >
            Download QR (PNG)
          </Button>
          <Button
            variant="ghost"
            disabled={downloading !== null}
            onClick={() =>
              void download('qr-svg', `/v1/practitioner-profile/me/share/qr?format=svg`, `${profile.handle}-qr.svg`)
            }
          >
            Download QR (SVG)
          </Button>
        </div>
      </Card>

      <Card padding="lg">
        <h2 className="text-[15px] font-bold text-[var(--desk-text)]">Profile PDF</h2>
        {entitlements?.downloadablePdf ? (
          <>
            <p className="mt-1 text-[13px] text-[var(--desk-text-body)]">
              A one-page sheet with your photo, qualifications, specialties and QR code.
            </p>
            <div className="mt-4">
              <Button
                disabled={downloading !== null}
                onClick={() =>
                  void download('pdf', '/v1/practitioner-profile/me/share/pdf', `${profile.handle}-profile.pdf`)
                }
              >
                Download profile PDF
              </Button>
            </div>
          </>
        ) : (
          <LockedFeature
            title="A printable one-page profile"
            body="The PDF is part of a paid plan. Everything else in the share kit is yours on the free plan."
            explanation="A printable one-page PDF of your profile is part of the {plan} plan."
            feature="downloadablePdf"
            planLabel={planLabel(PROFILE_FEATURE_TIERS.downloadablePdf)}
          />
        )}
      </Card>

      {/* ── Email signature section ── */}
      <Card padding="lg" className="xl:col-span-2">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-[15px] font-bold text-[var(--desk-text)]">Email signature</h2>
            <p className="mt-1 text-[13px] text-[var(--desk-text-body)]">
              Paste it under your emails — styled inline, so it looks the same everywhere. It now includes your credentials, specialties and public contact email from your profile when those are filled in.
            </p>
          </div>
          <Button variant="secondary" onClick={() => void copySignature()}>
            {copied === 'signature' ? 'Copied!' : 'Copy signature'}
          </Button>
        </div>

        {/* Template picker */}
        <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Signature template">
          {(Object.keys(TEMPLATE_LABELS) as EmailSignatureTemplate[]).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setSigTemplate(t)}
              className={[
                'rounded-[10px] border px-3 py-1.5 text-[12.5px] font-semibold transition-colors',
                sigTemplate === t
                  ? 'border-[var(--desk-pine-400)] bg-[var(--desk-pine-50)] text-[var(--desk-pine-700)]'
                  : 'border-[var(--desk-border)] bg-white text-[var(--desk-text-muted)] hover:border-[var(--desk-pine-200)] hover:text-[var(--desk-text-body)]',
              ].join(' ')}
            >
              {TEMPLATE_LABELS[t]}
            </button>
          ))}
        </div>

        {/* Live preview */}
        <div
          className="mt-3 rounded-[12px] border border-[var(--desk-border)] bg-white p-4"
          aria-label="Email signature preview"
        >
          <div dangerouslySetInnerHTML={{ __html: currentSignature }} />
        </div>

        {/* Step-by-step instructions */}
        <div className="mt-4 rounded-[14px] border border-[var(--desk-border)] bg-[var(--desk-surface)]">
          <p className="border-b border-[var(--desk-border)] px-4 py-3 text-[13px] font-semibold text-[var(--desk-text-body)]">
            How to add your signature
          </p>
          {/* Client tabs */}
          <div className="flex flex-wrap border-b border-[var(--desk-border)] px-2 pt-2" role="tablist" aria-label="Email client instructions">
            {(['gmail', 'outlook', 'apple', 'yahoo'] as const).map((c) => (
              <button
                key={c}
                role="tab"
                aria-selected={instrTab === c}
                aria-controls={`sig-instr-${c}`}
                type="button"
                onClick={() => setInstrTab(c)}
                className={[
                  'rounded-t-[10px] border-b-0 px-3 py-2 text-[12.5px] font-semibold transition-colors',
                  instrTab === c
                    ? 'border border-[var(--desk-border)] border-b-0 bg-white text-[var(--desk-text)]'
                    : 'border-b-2 border-b-[var(--desk-border)] text-[var(--desk-text-muted)] hover:text-[var(--desk-text-body)]',
                ].join(' ')}
              >
                {c === 'gmail' ? 'Gmail' : c === 'outlook' ? 'Outlook' : c === 'apple' ? 'Apple Mail' : 'Yahoo'}
              </button>
            ))}
          </div>

          <div role="tabpanel" id={`sig-instr-${instrTab}`} className="px-4 py-4">
            {instrTab === 'gmail' && (
              <ol className="flex list-inside list-decimal flex-col gap-2 text-[13px] text-[var(--desk-text-body)]">
                <li>In Gmail, click the gear icon ⚙️ then <b>See all settings</b>.</li>
                <li>Scroll to <b>Signature</b> and click to create or open a signature block.</li>
                <li>Copy your signature above (the <b>Copy signature</b> button), then paste it into the signature box.</li>
                <li>Make sure <b>Insert signature before quoted text</b> is selected.</li>
                <li>Click <b>Save Changes</b> at the bottom.</li>
              </ol>
            )}
            {instrTab === 'outlook' && (
              <>
                <p className="mb-3 text-[13px] font-semibold text-[var(--desk-text-body)]">Web (outlook.com)</p>
                <ol className="mb-4 flex list-inside list-decimal flex-col gap-2 text-[13px] text-[var(--desk-text-body)]">
                  <li>Click the ⚙️ gear icon and choose <b>View all Outlook settings</b>.</li>
                  <li>Go to <b>Mail → Compose and reply</b>.</li>
                  <li>Paste your signature into the <b>Email signature</b> field.</li>
                  <li>Click <b>Save</b>.</li>
                </ol>
                <p className="mb-3 text-[13px] font-semibold text-[var(--desk-text-body)]">Desktop ( Outlook for Windows / Mac )</p>
                <ol className="flex list-inside list-decimal flex-col gap-2 text-[13px] text-[var(--desk-text-body)]">
                  <li>Open Outlook and go to <b>File → Options → Mail → Signatures</b>.</li>
                  <li>Create a new signature and paste your signature there.</li>
                  <li>Set it as your default for new messages if you wish, then click <b>OK</b>.</li>
                </ol>
              </>
            )}
            {instrTab === 'apple' && (
              <ol className="flex list-inside list-decimal flex-col gap-2 text-[13px] text-[var(--desk-text-body)]">
                <li>Open the <b>Mail</b> app and go to <b>Mail → Settings</b> (or <b>Preferences</b> on older macOS).</li>
                <li>Click <b>Signatures</b>.</li>
                <li>Choose a mailbox on the left, then click the <b>+</b> to create a new signature.</li>
                <li>Paste your signature into the editor on the right.</li>
                <li>Assign it to your email account if you have more than one, then close the window.</li>
              </ol>
            )}
            {instrTab === 'yahoo' && (
              <ol className="flex list-inside list-decimal flex-col gap-2 text-[13px] text-[var(--desk-text-body)]">
                <li>Click the gear icon ⚙️ and choose <b>More settings</b>.</li>
                <li>Select <b>Writing email</b> on the left.</li>
                <li>Scroll to <b>Signature</b>, enable it and paste your signature into the box.</li>
                <li>Click <b>Save</b> at the bottom.</li>
              </ol>
            )}
          </div>
        </div>
      </Card>
    </div>
  );
}

function planLabel(tier: string): string {
  return tier.charAt(0) + tier.slice(1).toLowerCase();
}

function LockedFeature({
  title,
  body,
  explanation,
  feature,
  planLabel: plan,
}: {
  title: string;
  body: ReactNode;
  explanation: string;
  feature: 'downloadablePdf';
  planLabel: string;
}) {
  const openPrompt = () => {
    const message = explanation.replace('{plan}', plan);
    window.dispatchEvent(
      new CustomEvent(ENTITLEMENT_REQUIRED_EVENT, {
        detail: { requiredTier: PROFILE_FEATURE_TIERS[feature], feature, scope: 'profile', message },
      }),
    );
  };

  return (
    <>
      <div className="mt-4 rounded-[14px] border border-dashed border-[var(--desk-pine-200)] bg-[var(--desk-surface)] p-6 text-center">
        <div className="mx-auto h-16 w-12 rounded-[4px] border border-[var(--desk-pine-200)] bg-white shadow-sm" aria-hidden="true" />
        <p className="mt-3 text-[13px] font-semibold text-[var(--desk-text-body)]">{title}</p>
        <p className="mt-1 text-[12.5px] text-[var(--desk-text-muted)]">{body}</p>
        <p className="mt-2 text-[12px] font-bold text-[var(--desk-pine-600)]">Part of the {plan} plan</p>
      </div>
      <div className="mt-3">
        <Button variant="secondary" onClick={openPrompt}>
          See the {plan} plan
        </Button>
      </div>
    </>
  );
}
