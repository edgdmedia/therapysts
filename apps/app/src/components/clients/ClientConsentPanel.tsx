import { useCallback, useEffect, useState } from 'react';
import { Card } from '@therapysts/ui';
import { api } from '../../utils/apiClient';

interface ConsentRow {
  id: string;
  consentType: string;
  noticeVersion: string;
  method: string;
  note: string | null;
  givenAt: string;
  withdrawnAt: string | null;
  withdrawalNote: string | null;
}

interface Status {
  consentPending: boolean;
  held: string[];
  allowPublicJitsi: boolean;
  history: ConsentRow[];
}

const LABEL: Record<string, string> = {
  health_client: 'Health information recorded',
  transfer_client: 'Data stored and processed outside Nigeria',
  video_public_client: 'meet.jit.si as backup video',
};
const METHOD: Record<string, string> = {
  checkbox_booking: 'when booking',
  checkbox_intake: 'on a form',
  admin_recorded: 'recorded by the practice',
};
const day = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

const input = 'mt-1 w-full rounded-[10px] border border-[var(--desk-pine-200)] px-3 py-2 text-[13px] outline-none focus:border-[var(--desk-pine-600)]';
const btn = 'h-[34px] px-3.5 rounded-[10px] text-[12.5px] font-bold cursor-pointer disabled:opacity-50';

/**
 * The client's consents to this practice (GAID Art. 18(1)). A client the
 * practice added has none until they consent on their first form, or the
 * practice records consent collected on paper.
 */
export function ClientConsentPanel({ clientId }: { clientId: string }) {
  const [status, setStatus] = useState<Status | null>(null);
  const [mode, setMode] = useState<'record' | 'withdraw' | null>(null);
  const [types, setTypes] = useState<string[]>([]);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    api
      .get<Status>(`/v1/consents/clients/${clientId}`)
      .then((r) => setStatus(r && Array.isArray(r.held) && Array.isArray(r.history) ? r : null))
      .catch(() => setStatus(null));
  }, [clientId]);
  useEffect(load, [load]);

  if (!status) return null;
  const withdrawnHealth = !status.held.includes('health_client') && status.history.some((h) => h.consentType === 'health_client' && h.withdrawnAt);
  const offerable = ['health_client', 'transfer_client', ...(status.allowPublicJitsi ? ['video_public_client'] : [])];

  function open(next: 'record' | 'withdraw') {
    setMode(next);
    setTypes(next === 'record' ? offerable.filter((t) => !status!.held.includes(t)) : []);
    setNote('');
    setError(null);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      if (mode === 'record') await api.post(`/v1/consents/clients/${clientId}/record`, { types, note });
      else await api.post(`/v1/consents/clients/${clientId}/withdraw`, { type: types[0], note });
      setMode(null);
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card padding="p-[20px_24px]" className="space-y-4 bg-white border border-slate-100 shadow-sm rounded-2xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-[15px] font-bold text-[var(--desk-text)]">Consent</h3>
        <div className="flex gap-2">
          <button type="button" className={`${btn} border border-[var(--desk-pine-200)] text-[var(--desk-text)]`} onClick={() => open('record')}>
            Record consent
          </button>
          {status.held.length > 0 ? (
            <button type="button" className={`${btn} border border-[var(--desk-pine-200)] text-[var(--desk-danger)]`} onClick={() => open('withdraw')}>
              Record consent withdrawal
            </button>
          ) : null}
        </div>
      </div>

      {status.consentPending ? (
        <p role="status" className="rounded-[12px] border border-[var(--desk-pending-border)] bg-[var(--desk-pending-bg)] px-3.5 py-2.5 text-[12.5px] text-[var(--desk-pending)]">
          {withdrawnHealth ? (
            <>
              <strong>Consent withdrawn.</strong> This client withdrew consent to health information being recorded. No new forms or assessments can be sent. Existing records are kept; erasing them is the practice's decision.
            </>
          ) : (
            <>
              <strong>Consent pending.</strong> This client has not yet consented to health information being recorded or to data being stored outside Nigeria. They will be asked on their first form. Assessments can't be sent until then. If they signed a paper form, record it here.
            </>
          )}
        </p>
      ) : null}

      {mode ? (
        <form onSubmit={submit} className="space-y-3 rounded-[12px] border border-[var(--desk-pine-200)] p-3.5">
          <fieldset className="space-y-1.5">
            <legend className="text-[12.5px] font-bold text-[var(--desk-text)]">{mode === 'record' ? 'Which consents did the client give?' : 'Which consent did the client withdraw?'}</legend>
            {(mode === 'record' ? offerable : status.held).map((t) => (
              <label key={t} className="flex items-center gap-2 text-[12.5px] cursor-pointer">
                <input
                  type={mode === 'record' ? 'checkbox' : 'radio'}
                  name="consent-type"
                  checked={types.includes(t)}
                  onChange={(e) => setTypes(mode === 'record' ? (e.target.checked ? [...types, t] : types.filter((x) => x !== t)) : [t])}
                />
                {LABEL[t] ?? t}
              </label>
            ))}
          </fieldset>
          <label className="block text-[12.5px] font-bold text-[var(--desk-text)]">
            {mode === 'record' ? 'How was it collected?' : 'How did the client withdraw?'}
            <input className={input} value={note} onChange={(e) => setNote(e.target.value)} placeholder={mode === 'record' ? 'e.g. Paper form signed in clinic, 2 Dec' : 'e.g. Asked by phone, 2 Dec'} required />
          </label>
          {error ? <p role="alert" className="text-[12px] font-medium text-rose-700">{error}</p> : null}
          <div className="flex gap-2">
            <button type="submit" disabled={busy || !types.length || !note.trim()} className={`${btn} bg-[var(--desk-pine-600)] text-white`}>
              Save
            </button>
            <button type="button" className={`${btn} text-[var(--desk-text-muted)]`} onClick={() => setMode(null)}>
              Cancel
            </button>
          </div>
        </form>
      ) : null}

      {status.history.length ? (
        <ul className="divide-y divide-slate-100 text-[12.5px]">
          {status.history.map((h) => (
            <li key={h.id} className="flex flex-wrap justify-between gap-2 py-2">
              <span className="font-semibold text-[var(--desk-text)]">{LABEL[h.consentType] ?? h.consentType}</span>
              <span className="text-[var(--desk-text-muted)]">
                Given {day(h.givenAt)} {METHOD[h.method] ?? ''}
                {h.note ? ` (${h.note})` : ''}
                {h.withdrawnAt ? ` · withdrawn ${day(h.withdrawnAt)}${h.withdrawalNote ? ` (${h.withdrawalNote})` : ''}` : ''}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-[12.5px] text-[var(--desk-text-muted)]">No consent recorded yet.</p>
      )}
    </Card>
  );
}
