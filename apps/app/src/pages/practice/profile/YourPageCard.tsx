import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button, Card, useToast } from '@therapysts/ui';
import { useAuth } from '../../../context/AuthContext';
import { useEntitlements } from '../../../utils/entitlements';
import { profileApi, type Checklist, type ProfileStatus } from './profileApi';

const dismissKey = (tenantId: string) => `book-button-offer-dismissed:${tenantId}`;

function readDismissed(tenantId: string | undefined): boolean {
  if (!tenantId) return false;
  try {
    return localStorage.getItem(dismissKey(tenantId)) === '1';
  } catch {
    return false;
  }
}

/**
 * Dashboard reminders about the therapist's own page: a draft is not public
 * yet, or a published page has no Book button although the practice can take
 * bookings. Says nothing to someone who took their profile down.
 */
export function YourPageCard(): React.ReactElement | null {
  const toast = useToast();
  const tenantId = useAuth().profile?.tenantId ?? undefined;
  const [status, setStatus] = useState<ProfileStatus | null>(null);
  const [blockers, setBlockers] = useState<Checklist['blockers']>([]);
  const [couldBook, setCouldBook] = useState(false);
  const [dismissed, setDismissed] = useState(() => readDismissed(tenantId));
  const [busy, setBusy] = useState(false);
  const plan = useEntitlements(couldBook && !dismissed);

  useEffect(() => {
    let live = true;
    async function load() {
      const profile = await profileApi.getOwn();
      if (!live || !profile) return;
      if (profile.status === 'DRAFT') {
        const checklist = await profileApi.checklist().catch(() => null);
        if (live) setBlockers(checklist?.blockers ?? []);
      } else if (profile.status === 'PUBLISHED') {
        const booking = await profileApi.booking();
        if (live) setCouldBook(booking.mode === 'NONE' && booking.deskReady);
      }
      if (live) setStatus(profile.status);
    }
    // Reception and admin staff have no profile and get a 403: nothing to remind them of.
    load().catch(() => undefined);
    return () => {
      live = false;
    };
  }, []);

  if (status === 'DRAFT') {
    return (
      <Card padding="lg" aria-labelledby="your-page-title" className="space-y-3">
        <h2 id="your-page-title" className="text-[17px] font-bold text-[var(--desk-text)]">
          Your profile isn't live yet
        </h2>
        <p className="text-[13px] text-[var(--desk-text-muted)]">
          {blockers.length ? 'Clients can read about you once it is published. Still to do:' : 'Everything is ready. Publish it so clients can read about you.'}
        </p>
        {blockers.length > 0 && (
          <ul className="list-disc pl-5 space-y-1 text-[13px] text-[var(--desk-text-body)]">
            {blockers.map((b) => (
              <li key={b.key}>{b.message}</li>
            ))}
          </ul>
        )}
        <Link to="/dashboard/profile" className="inline-block text-[13px] font-bold text-[var(--desk-pine-600)] underline">
          Finish my profile
        </Link>
      </Card>
    );
  }

  if (!couldBook || dismissed || !plan?.entitlements.desk) return null;

  async function addButton() {
    setBusy(true);
    try {
      await profileApi.setBooking({ mode: 'DESK' });
      setCouldBook(false);
      toast.success('Clients can now book from your profile');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setBusy(false);
    }
  }

  function notNow() {
    try {
      if (tenantId) localStorage.setItem(dismissKey(tenantId), '1');
    } catch {
      // Storage blocked: the card simply comes back next time.
    }
    setDismissed(true);
  }

  return (
    <Card padding="lg" aria-labelledby="your-page-title" className="space-y-3">
      <h2 id="your-page-title" className="text-[17px] font-bold text-[var(--desk-text)]">
        Your profile has no Book button
      </h2>
      <p className="text-[13px] text-[var(--desk-text-muted)]">
        Clients can read about you there, but not choose a time. Your practice is ready to take bookings.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => void addButton()} disabled={busy}>
          {busy ? 'Adding…' : 'Add a Book button'}
        </Button>
        <Button variant="ghost" onClick={notNow} disabled={busy}>
          Not now
        </Button>
      </div>
    </Card>
  );
}
