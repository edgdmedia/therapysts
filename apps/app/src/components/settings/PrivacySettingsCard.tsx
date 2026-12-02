import { useEffect, useState } from 'react';
import { Eyebrow } from '@therapysts/ui';
import { api, apiDownload } from '../../utils/apiClient';
import { MARKETING_HOST } from '../../config/domains';

const btn = 'h-[36px] px-4 rounded-[12px] text-[12.5px] font-bold cursor-pointer disabled:opacity-50';

/**
 * Settings → Privacy. Staff can withdraw their own consent to transfers abroad
 * (the account is not closed for them). Practice admins also get the
 * meet.jit.si switch and the consent records for NDPC audits.
 */
export function PrivacySettingsCard({ isAdmin }: { isAdmin: boolean }) {
  const [confirming, setConfirming] = useState(false);
  const [withdrawn, setWithdrawn] = useState(false);
  const [jitsi, setJitsi] = useState<boolean | null>(null);
  const [ack, setAck] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isAdmin) return;
    api
      .get<{ allowPublicJitsi: boolean }>('/v1/consents/settings/public-video')
      .then((r) => setJitsi(r.allowPublicJitsi))
      .catch(() => setJitsi(null));
  }, [isAdmin]);

  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="bg-white rounded-[24px] border border-[var(--desk-border)] p-[24px_26px] space-y-6">
      <div>
        <Eyebrow className="mb-1">PRIVACY</Eyebrow>
        <h3 className="text-[15px] font-bold tracking-[-0.01em] text-[var(--desk-text)]">Your consent and your practice's records</h3>
      </div>

      <section className="space-y-2">
        <h4 className="text-[13px] font-bold text-[var(--desk-text)]">Withdraw consent to international transfer</h4>
        {withdrawn ? (
          <p role="status" className="text-[12.5px] text-[var(--desk-text-muted)]">
            Your consent is withdrawn and recorded. Your account is still open. If you want it closed, the practice owner can close the practice under Settings, or email privacy@{MARKETING_HOST}.
          </p>
        ) : confirming ? (
          <div className="space-y-3 rounded-[12px] border border-[var(--desk-pending-border)] bg-[var(--desk-pending-bg)] p-3.5 text-[12.5px] text-[var(--desk-pending)]">
            <p>
              Therapysts can't run without storing your data outside Nigeria: our servers are in Germany and our providers are in the EU, the US and elsewhere. Withdrawing means we should stop processing your data, which in practice means closing your account. We won't close it automatically. You'll be asked again the next time you sign in.
            </p>
            <div className="flex gap-2">
              <button type="button" disabled={busy} className={`${btn} bg-[var(--desk-danger)] text-white`} onClick={() => run(async () => {
                await api.post('/v1/consents/mine/withdraw', {});
                setWithdrawn(true);
                setConfirming(false);
              })}>
                Withdraw consent
              </button>
              <button type="button" className={`${btn} text-[var(--desk-text-muted)]`} onClick={() => setConfirming(false)}>
                Keep it
              </button>
            </div>
          </div>
        ) : (
          <button type="button" className={`${btn} border border-[var(--desk-pine-200)] text-[var(--desk-danger)]`} onClick={() => setConfirming(true)}>
            Withdraw consent…
          </button>
        )}
      </section>

      {isAdmin ? (
        <>
          <section className="space-y-2">
            <h4 className="text-[13px] font-bold text-[var(--desk-text)]">Allow meet.jit.si as last-resort video fallback</h4>
            <p className="text-[12.5px] text-[var(--desk-text-muted)]">
              Used only when the usual video services are unavailable, and only for clients who have consented to it. Off unless you turn it on.
            </p>
            {jitsi === null ? null : jitsi ? (
              <button type="button" disabled={busy} className={`${btn} border border-[var(--desk-pine-200)] text-[var(--desk-text)]`} onClick={() => run(async () => {
                await api.patch('/v1/consents/settings/public-video', { enabled: false });
                setJitsi(false);
              })}>
                Turn off
              </button>
            ) : (
              <div className="space-y-2.5">
                <label className="flex items-start gap-2.5 text-[12.5px] text-[var(--desk-text)] cursor-pointer">
                  <input type="checkbox" className="mt-0.5" checked={ack} onChange={(e) => setAck(e.target.checked)} />
                  <span>
                    I understand that meet.jit.si is a free public service run by 8x8 in the United States, that no data protection agreement covers it, and that we must get each client's explicit consent before it is used for their sessions.
                  </span>
                </label>
                <button type="button" disabled={busy || !ack} className={`${btn} bg-[var(--desk-pine-600)] text-white`} onClick={() => run(async () => {
                  await api.patch('/v1/consents/settings/public-video', { enabled: true, acknowledged: true });
                  setJitsi(true);
                  setAck(false);
                })}>
                  Turn on
                </button>
              </div>
            )}
          </section>

          <section className="space-y-2">
            <h4 className="text-[13px] font-bold text-[var(--desk-text)]">Consent records</h4>
            <p className="text-[12.5px] text-[var(--desk-text-muted)]">Every consent given or withdrawn in this practice, with the notice version, for audits by the NDPC.</p>
            <button type="button" disabled={busy} className={`${btn} border border-[var(--desk-pine-200)] text-[var(--desk-text)]`} onClick={() => run(() => apiDownload('/v1/consents/export.csv', `consents-${new Date().toISOString().slice(0, 10)}.csv`))}>
              Download CSV
            </button>
          </section>
        </>
      ) : null}

      {error ? <p role="alert" className="text-[12px] font-medium text-rose-700">{error}</p> : null}
    </div>
  );
}
