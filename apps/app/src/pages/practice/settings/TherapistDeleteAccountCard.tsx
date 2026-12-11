import { useState, type FormEvent } from 'react';
import { Button, Card, Eyebrow, Input } from '@therapysts/ui';
import { api } from '../../../utils/apiClient';
import { useAuth } from '../../../context/AuthContext';

/**
 * A therapist deletes their own account. The practice they own closes with
 * it (subscription cancelled, clients' access ended, records kept for the
 * retention period, then erased); their public profile and sign-in go now.
 * A practice that took bookings is confirmed by typing its address.
 */
export function TherapistDeleteAccountCard() {
  const { profile, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [address, setAddress] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (profile?.role !== 'OWNER') return null;
  const hasDesk = profile.onboardingIntent !== 'PROFILE';
  const slug = profile.tenantSlug ?? '';

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api.post('/v1/privacy/me/delete-therapist-account', { password, confirmSlugs: hasDesk ? [address] : [] });
      await logout().catch(() => undefined); // the sessions are already gone
      window.location.assign('/');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Your account could not be deleted. Try again.');
      setBusy(false);
    }
  };

  const reset = () => {
    setOpen(false);
    setPassword('');
    setAddress('');
    setError(null);
  };

  return (
    <Card padding="p-6" className="space-y-3">
        <Eyebrow>DELETE ACCOUNT</Eyebrow>
        {!open ? (
          <>
            <p className="m-0 text-[13px] text-[var(--desk-text-muted)]">Stop using Therapysts, remove your profile and close your practice.</p>
            <div>
              <Button variant="secondary" onClick={() => setOpen(true)}>
                Delete my account…
              </Button>
            </div>
          </>
        ) : (
          <form onSubmit={submit} className="space-y-3">
            <div className="text-[13px] text-[var(--desk-text-body)] space-y-2">
              <p className="m-0">
                <b>What goes now:</b> your public profile and its link, your sign-in, and any subscription, which is cancelled so you're not charged
                again.
              </p>
              {hasDesk ? (
                <p className="m-0">
                  <b>Your practice closes:</b> {profile.practiceName || 'your practice'} stops taking bookings and its team and clients lose access. Its
                  clients' records are kept for 30 days, so export anything you must keep, then erased.
                </p>
              ) : null}
              <p className="m-0">This can't be undone.</p>
            </div>
            <Input
              label="Your password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setPassword(e.target.value)}
              required
            />
            {hasDesk ? (
              <Input
                label={`Type your practice address, ${slug}, to confirm`}
                autoComplete="off"
                value={address}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setAddress(e.target.value)}
                required
              />
            ) : null}
            {error && (
              <p role="alert" className="m-0 text-[13px] font-semibold text-[var(--desk-danger)]">
                {error}
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              {/* A plain button: the UI Button hardcodes type="button", which never submits the form. */}
              <button
                type="submit"
                disabled={busy || !password || (hasDesk && address.trim().toLowerCase() !== slug.toLowerCase())}
                className="h-[44px] px-5 rounded-[14px] bg-[var(--desk-danger)] text-white text-sm font-bold inline-flex items-center justify-center cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {busy ? 'Deleting…' : 'Delete my account for good'}
              </button>
              <Button variant="ghost" onClick={reset} disabled={busy}>
                Keep my account
              </Button>
            </div>
          </form>
        )}
    </Card>
  );
}
