import { useState } from 'react';
import { api } from '../../utils/apiClient';
import { ConsentNotice, consentComplete, useMyConsents, type GivenConsent } from './ConsentNotice';

/**
 * Staff without a valid transfer consent (an account from before consent was
 * collected, a notice that changed and needs consent again, or consent they
 * withdrew) are asked on sign-in. The alternative is to sign out.
 */
export function StaffConsentPrompt({ enabled, onSignOut }: { enabled: boolean; onSignOut: () => void }) {
  const { missing, notice, reload } = useMyConsents(enabled);
  const [consent, setConsent] = useState<GivenConsent | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!enabled || !notice || !missing.includes('transfer_staff')) return null;

  async function save() {
    setBusy(true);
    setError(null);
    try {
      await api.post('/v1/consents/mine', consent);
      reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save. Try again.');
      reload();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[var(--desk-sidebar)]/60 p-4" role="dialog" aria-modal="true" aria-labelledby="staff-consent-title">
      <div className="w-full max-w-[520px] space-y-4 rounded-[20px] bg-white p-6 shadow-xl">
        <h2 id="staff-consent-title" className="text-[17px] font-bold text-[var(--desk-text)]">
          Before you continue
        </h2>
        <ConsentNotice notice={notice} value={consent} onChange={setConsent} idPrefix="staff-consent" />
        {error ? <p role="alert" className="text-[12px] font-medium text-rose-700">{error}</p> : null}
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" onClick={onSignOut} className="h-[40px] cursor-pointer rounded-[12px] px-4 text-[13px] font-semibold text-[var(--desk-text-muted)]">
            Sign out
          </button>
          <button
            type="button"
            disabled={busy || !consentComplete(notice, consent)}
            onClick={() => void save()}
            className="h-[40px] cursor-pointer rounded-[12px] bg-[var(--desk-pine-600)] px-4 text-[13px] font-bold text-white disabled:cursor-not-allowed disabled:opacity-50"
          >
            Continue
          </button>
        </div>
      </div>
    </div>
  );
}
