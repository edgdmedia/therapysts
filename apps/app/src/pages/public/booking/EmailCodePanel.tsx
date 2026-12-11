import React, { useEffect, useRef, useState } from 'react';
import { Button } from '@therapysts/ui';
import { api } from '../../../utils/apiClient';

const field =
  'w-full h-12 px-3.5 rounded-[14px] bg-[var(--desk-surface)] border border-[var(--desk-border)] text-[18px] tracking-[0.3em] text-[var(--desk-text)] outline-none focus:bg-white focus:border-[var(--desk-border-strong)] focus:shadow-[0_0_0_3px_var(--brand-ring)]';

/**
 * A free session asks the client to prove the email is theirs once (launch
 * audit 10): the API refuses it with EMAIL_CODE_REQUIRED until they do. Sends
 * the code when shown, then hands back to the booking once it checks out.
 */
export function EmailCodePanel({ email, onVerified }: { email?: string | null; onVerified: () => void }) {
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const sent = useRef(false);

  async function send(again = false) {
    setError(null);
    try {
      await api.post('/v1/auth/booking-code', {});
      if (again) setNote('A new code is on its way.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'We could not send the code. Try again in a minute.');
    }
  }

  useEffect(() => {
    if (sent.current) return;
    sent.current = true;
    void send();
  }, []);

  async function verify(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api.post('/v1/auth/booking-code/verify', { code: code.trim() });
      onVerified();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'That code did not work.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={verify} className="flex flex-col gap-3 rounded-[20px] border border-[var(--desk-border)] bg-white p-4">
      <p className="text-[14.5px] font-bold text-[var(--desk-text)]">Confirm your email to book</p>
      <p className="text-[13.5px] leading-[1.55] text-[var(--desk-text-body)]">
        This session is free, so we check the booking is really yours. We sent a 6-digit code to {email || 'your email'}.
      </p>
      <label className="flex flex-col gap-1.5 text-[12.5px] font-semibold text-[var(--desk-text-body)]">
        6-digit code
        <input
          className={field}
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
          inputMode="numeric"
          autoComplete="one-time-code"
          required
        />
      </label>
      {error ? <p role="alert" className="text-[13px] text-[var(--desk-danger)]">{error}</p> : null}
      {note && !error ? <p className="text-[13px] text-[var(--desk-text-body)]">{note}</p> : null}
      {/* A plain button: the UI Button hardcodes type="button", which never submits the form. */}
      <button
        type="submit"
        disabled={busy || code.length !== 6}
        className="h-[52px] px-6 rounded-[18px] bg-[var(--desk-pine-600)] text-white text-[15px] font-bold inline-flex items-center justify-center cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
      >
        {busy ? 'One moment…' : 'Confirm and book'}
      </button>
      <button type="button" onClick={() => void send(true)} className="self-start text-[13px] font-bold underline cursor-pointer text-[var(--desk-text-body)]">
        Send a new code
      </button>
    </form>
  );
}
