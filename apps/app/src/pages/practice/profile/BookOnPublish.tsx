import React, { useEffect, useRef, useState } from 'react';
import { TENANT_ROOT_DOMAIN } from '../../../config/domains';
import { useEntitlements } from '../../../utils/entitlements';
import { profileApi, type BookingInfo, type BookingMode, type ProfileStatus } from './profileApi';

export interface BookOnPublishState {
  /** A draft set to "Contact only" whose practice can take bookings, on a plan with Desk. */
  offered: boolean;
  throughTherapysts: boolean;
  setThroughTherapysts(on: boolean): void;
  /** A choice saved in "How clients book you" settles this one too. */
  onBookingSaved(mode: BookingMode): void;
  /** Saves the booking choice when offered and wanted, then publishes. Throws if either fails. */
  publish(): ReturnType<typeof profileApi.publish>;
}

/**
 * Drafts made at practice signup start as "Contact only", so publishing one
 * would give a page with no Book button. Publishing therefore asks, with
 * booking through Therapysts already chosen.
 */
export function useBookOnPublish(status: ProfileStatus | undefined): BookOnPublishState {
  const draft = status === 'DRAFT';
  const plan = useEntitlements(draft);
  const [booking, setBooking] = useState<Pick<BookingInfo, 'mode' | 'deskReady'> | null>(null);
  const [throughTherapysts, setThroughTherapysts] = useState(true);
  // What the API holds: it changes ahead of `booking` when publishing fails after the choice was saved.
  const saved = useRef<BookingMode>('NONE');

  useEffect(() => {
    if (!draft) return;
    let live = true;
    profileApi
      .booking()
      .then((b) => live && setBooking(b))
      // Unreadable: publish as it stands, without the choice.
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [draft]);

  const offered = draft && booking?.mode === 'NONE' && booking.deskReady && plan?.entitlements.desk === true;

  return {
    offered,
    throughTherapysts,
    setThroughTherapysts,
    onBookingSaved(mode) {
      setBooking((b) => (b ? { ...b, mode } : b));
      setThroughTherapysts(mode !== 'NONE');
      saved.current = mode;
    },
    async publish() {
      // First, so a refusal leaves the draft unpublished rather than live with no Book button.
      const mode = throughTherapysts ? 'DESK' : 'NONE';
      if (offered && saved.current !== mode) {
        await profileApi.setBooking({ mode });
        saved.current = mode;
      }
      return profileApi.publish();
    },
  };
}

/** The choice itself, shown just above Publish. */
export function BookOnPublish({ state }: { state: BookOnPublishState }): React.ReactElement | null {
  const name = React.useId();
  if (!state.offered) return null;
  const option = (value: 'DESK' | 'NONE', label: string) => (
    <label className="flex items-center gap-2 cursor-pointer text-[13px] text-[var(--desk-text-body)]">
      <input
        type="radio"
        name={name}
        value={value}
        checked={state.throughTherapysts === (value === 'DESK')}
        onChange={() => state.setThroughTherapysts(value === 'DESK')}
        className="h-4 w-4 accent-[var(--desk-pine-600)]"
      />
      {label}
    </label>
  );
  return (
    <fieldset className="flex flex-col gap-2 min-w-0">
      <legend className="mb-1.5 text-[12px] font-bold text-[var(--desk-text-body)]">How should clients book you?</legend>
      {option('DESK', 'Clients book through Therapysts')}
      {option('NONE', 'Contact only')}
    </fieldset>
  );
}

/** Said before publishing: a solo therapist's profile replaces their practice homepage. */
export function FrontPageNotice({ slug }: { slug?: string | null }): React.ReactElement | null {
  if (!slug) return null;
  return <p className="text-[12px] text-[var(--desk-text-muted)]">{`This will also become the front page of ${slug}.${TENANT_ROOT_DOMAIN}.`}</p>;
}
