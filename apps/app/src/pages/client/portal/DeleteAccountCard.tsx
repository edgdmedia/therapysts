import { useState, type FormEvent } from 'react';
import { Button, Card, Eyebrow, Input } from '@therapysts/ui';
import { api } from '../../../utils/apiClient';
import { useAuth } from '../../../context/AuthContext';

/**
 * Feedback #6: a client deletes their own account. Their login and personal
 * details go at every practice they see; what a practice must keep by law
 * stays with it, no longer linked to them. Asks for the password again.
 */
export function DeleteAccountCard() {
  const { logout } = useAuth();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api.post('/v1/privacy/me/delete-account', { password });
      await logout().catch(() => undefined); // the sessions are already gone
      window.location.assign('/');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Your account could not be deleted. Try again.');
      setBusy(false);
    }
  };

  return (
    <Card padding="p-5" className="space-y-3">
      <Eyebrow>DELETE ACCOUNT</Eyebrow>
      {!open ? (
        <>
          <p className="m-0 text-[13px] text-[var(--desk-text-muted)]">Stop using Therapysts and remove your details.</p>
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
              <b>What goes now:</b> your sign-in, name, email, phone, date of birth, emergency contact and notifications, at every practice you see
              through Therapysts.
            </p>
            <p className="m-0">
              <b>What stays:</b> session notes, assessment results and payment records your practice must keep by law. They stay with the practice, no
              longer linked to your name.
            </p>
            <p className="m-0">Cancel any booked sessions first. This can't be undone.</p>
          </div>
          <Input label="Your password" type="password" autoComplete="current-password" value={password} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setPassword(e.target.value)} required />
          {error && (
            <p role="alert" className="m-0 text-[13px] font-semibold text-[var(--desk-danger)]">
              {error}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            {/* A plain button: the UI Button hardcodes type="button", which never submits the form. */}
            <button
              type="submit"
              disabled={busy || !password}
              className="h-[44px] px-5 rounded-[14px] bg-[var(--desk-danger)] text-white text-sm font-bold inline-flex items-center justify-center cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {busy ? 'Deleting…' : 'Delete my account for good'}
            </button>
            <Button variant="ghost" onClick={() => { setOpen(false); setPassword(''); setError(null); }} disabled={busy}>
              Keep my account
            </Button>
          </div>
        </form>
      )}
    </Card>
  );
}
