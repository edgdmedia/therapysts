import { useEffect, useId, useState } from 'react';
import { Button, Input, useToast } from '@therapysts/ui';
import { TENANT_ROOT_DOMAIN } from '../../../config/domains';
import { profileApi, type BookingInfo, type BookingMode } from './profileApi';
import { useStartBookingSetup } from './useStartBookingSetup';

const CHOICES: { mode: BookingMode; title: string; body: string; recommended?: boolean }[] = [
  {
    mode: 'DESK',
    title: 'Clients book through Therapysts',
    body: 'Times and fees come from your dashboard. Clients pay in naira when they book and get confirmations and reminders. Booking also brings your forms, assessments and encrypted session notes into the same practice record.',
    recommended: true,
  },
  { mode: 'EXTERNAL', title: 'Use my own booking link', body: 'Your "Book a session" button opens a booking page you already use elsewhere.' },
  { mode: 'NONE', title: 'Contact only', body: 'No booking button. Clients reach you by the email and links on your profile.' },
];

const MISSING_TEXT: Record<'service' | 'availability', string> = {
  service: 'a service with its fee',
  availability: 'the times you are open',
};

const errorText = (err: unknown) => (err instanceof Error ? err.message : 'Something went wrong');

/**
 * How clients book from the profile (§6.9). Saved on its own (PUT me/booking),
 * separate from the profile text. Booking through Therapysts comes first and
 * is recommended; it can only be chosen once the practice can take bookings,
 * and until then offers the set-up instead.
 */
export function BookingChoice({ saveFirst, onSaved }: { saveFirst?: () => Promise<boolean>; onSaved?: (mode: BookingMode) => void } = {}) {
  const toast = useToast();
  const name = useId();
  const { start, busy: starting } = useStartBookingSetup(saveFirst);
  const [info, setInfo] = useState<BookingInfo | null>(null);
  const [mode, setMode] = useState<BookingMode>('DESK');
  const [link, setLink] = useState('');
  // §6.2: the DESK set-up confirms or renames the booking address.
  const [slug, setSlug] = useState('');
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  // The practice clients book through: chosen here, not whichever practice is open.
  const [practice, setPractice] = useState<string | null>(null);
  const [savedPractice, setSavedPractice] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    profileApi
      .booking()
      .then((b) => {
        if (!live) return;
        setInfo(b);
        setMode(b.mode);
        setLink(b.externalBookingUrl ?? '');
        setSlug(b.deskSlug ?? '');
        setPractice(b.practice?.profileId ?? null);
        setSavedPractice(b.practice?.profileId ?? null);
      })
      .catch((err) => live && setLoadError(errorText(err)));
    return () => {
      live = false;
    };
  }, []);

  /** Another practice: its readiness and booking address. */
  async function choosePractice(profileId: string) {
    setPractice(profileId);
    try {
      const b = await profileApi.booking(profileId);
      setInfo((cur) => (cur ? { ...cur, deskReady: b.deskReady, deskMissing: b.deskMissing, deskSlug: b.deskSlug, practice: b.practice, canRenameSlug: b.canRenameSlug } : b));
      setSlug(b.deskSlug ?? '');
    } catch (err) {
      toast.error(errorText(err));
    }
  }

  if (loadError) return <p className="text-[13px] text-[var(--desk-danger)]">Could not load your booking choice: {loadError}</p>;
  if (!info) return <p className="text-[13px] text-[var(--desk-text-muted)]">Loading your booking choice…</p>;

  const deskBlocked = mode === 'DESK' && !info.deskReady;
  const slugChanged = slug.trim() !== (info.deskSlug ?? '');
  const several = (info.practices?.length ?? 0) > 1;
  const unchanged =
    mode === info.mode &&
    (mode !== 'EXTERNAL' || link.trim() === (info.externalBookingUrl ?? '')) &&
    (mode !== 'DESK' || (!slugChanged && practice === savedPractice));

  async function save() {
    setSaving(true);
    try {
      const next = await profileApi.setBooking(
        mode === 'EXTERNAL'
          ? { mode, externalBookingUrl: link.trim() }
          : mode === 'DESK'
            ? { mode, ...(practice ? { practice } : {}), ...(slug.trim() && info.canRenameSlug !== false ? { slug: slug.trim() } : {}) }
            : { mode },
      );
      setInfo(next);
      setSlug(next.deskSlug ?? '');
      if (mode === 'DESK') setSavedPractice(next.practice?.profileId ?? null);
      onSaved?.(next.mode);
      toast.success('Booking choice saved');
    } catch (err) {
      toast.error(errorText(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <fieldset className="flex flex-col gap-3 min-w-0">
      <legend className="text-[14px] font-bold text-[var(--desk-text)] mb-2">How clients book you</legend>
      {CHOICES.map((c) => {
        const checked = mode === c.mode;
        return (
          <label
            key={c.mode}
            className={`flex gap-3 rounded-[16px] border p-4 cursor-pointer transition-colors ${
              checked ? 'border-[var(--desk-pine-600)] bg-[var(--desk-pine-050)]' : 'border-[var(--desk-border)] bg-white hover:border-[var(--desk-pine-200)]'
            }`}
          >
            <input type="radio" name={name} value={c.mode} checked={checked} onChange={() => setMode(c.mode)} className="mt-1 h-4 w-4 accent-[var(--desk-pine-600)] shrink-0" />
            <span className="min-w-0">
              <span className="flex flex-wrap items-center gap-2">
                <span className="text-[14.5px] font-bold text-[var(--desk-text)]">{c.title}</span>
                {c.recommended && (
                  <span className="text-[10px] font-black uppercase tracking-[0.14em] text-[var(--desk-pine-600)] bg-[var(--desk-pine-100)] rounded-full px-2 py-0.5">Recommended</span>
                )}
                {info.mode === c.mode && <span className="text-[12px] text-[var(--desk-text-muted)]">· current</span>}
              </span>
              <span className="block mt-0.5 text-[13px] leading-relaxed text-[var(--desk-text-body)]">{c.body}</span>
            </span>
          </label>
        );
      })}

      {mode === 'EXTERNAL' && (
        <Input
          label="Your booking link"
          optionalLabel="(https:// link)"
          type="url"
          value={link}
          onChange={(e: React.ChangeEvent<HTMLInputElement>) => setLink(e.target.value)}
        />
      )}

      {mode === 'DESK' && several && (
        <label className="flex flex-col gap-1 text-[13px] font-bold text-[var(--desk-text-body)]">
          Clients book you through
          <select
            value={practice ?? ''}
            onChange={(e) => void choosePractice(e.target.value)}
            className="h-[42px] rounded-[13px] border border-[var(--desk-border)] bg-[var(--desk-surface)] px-3 text-[13.5px] font-semibold"
          >
            {info.practices.map((p) => (
              <option key={p.profileId} value={p.profileId}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
      )}

      {/* At a practice I don't own its address is just where my Book button goes: no rename, no explanation. */}
      {mode === 'DESK' && info.deskSlug && info.canRenameSlug === false && (
        <p className="text-[12px] text-[var(--desk-text-muted)]">
          Clients book you at {info.deskSlug}.{TENANT_ROOT_DOMAIN}/book.
        </p>
      )}

      {mode === 'DESK' && info.deskSlug && info.canRenameSlug !== false && (
        <div className="flex flex-col gap-1">
          <Input
            label="Your booking address"
            optionalLabel="(clients book you here)"
            value={slug}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSlug(e.target.value)}
          />
          <p className="text-[12px] text-[var(--desk-text-muted)]">
            {(slug.trim() || info.deskSlug)}.{TENANT_ROOT_DOMAIN}/book
            {slugChanged && ' · the old address keeps working and redirects here'}
          </p>
        </div>
      )}

      {deskBlocked && (
        <div role="status" className="rounded-[16px] bg-[var(--desk-pending-bg)] border border-[var(--desk-pending-border)] p-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <p className="text-[13px] leading-relaxed text-[var(--desk-pending)]">
            To take bookings {several && info.practice ? `at ${info.practice.name}` : 'here'}, add {info.deskMissing.map((m) => MISSING_TEXT[m]).join(' and ')}.
          </p>
          <Button onClick={() => void start(info.deskMissing, practice ?? undefined)} disabled={starting}>
            {starting ? 'Opening…' : 'Set up booking · takes about 5 minutes'}
          </Button>
        </div>
      )}

      {info.mode === 'DESK' && info.deskBookingUrl && (
        <p className="text-[13px] text-[var(--desk-text-body)]">
          Your Book button opens <a className="font-semibold text-[var(--desk-pine-600)] underline" href={info.deskBookingUrl} target="_blank" rel="noreferrer">{info.deskBookingUrl}</a>
        </p>
      )}

      <div className="flex justify-end">
        <Button variant="secondary" onClick={() => void save()} disabled={saving || unchanged || deskBlocked || (mode === 'EXTERNAL' && !link.trim())}>
          {saving ? 'Saving…' : 'Save booking choice'}
        </Button>
      </div>
    </fieldset>
  );
}
