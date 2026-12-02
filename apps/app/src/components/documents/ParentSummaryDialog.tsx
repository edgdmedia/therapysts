import { useState } from 'react';
import { DocumentDialog, inputClass } from './DocumentDialog';
import { Plus, X } from 'lucide-react';

const today2 = new Date().toISOString().slice(0, 10);
const threeMonthsAgo = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

interface ParentSummaryDialogProps {
  clientId: string;
  clientName: string;
  primaryColor: string;
  onClose: () => void;
  onExport: (body: {
    from: string;
    to: string;
    recipient: string;
    progress: string;
    tips: string[];
  }) => Promise<void>;
}

export function ParentSummaryDialog({ clientId, clientName, primaryColor, onClose, onExport }: ParentSummaryDialogProps) {
  const [recipient, setRecipient] = useState('');
  const [from, setFrom] = useState(threeMonthsAgo);
  const [to, setTo] = useState(today2);
  const [progress, setProgress] = useState('');
  const [tips, setTips] = useState<string[]>(['', '', '']);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function updateTip(i: number, v: string) {
    setTips((prev) => { const next = [...prev]; next[i] = v; return next; });
  }

  function addTip() {
    if (tips.length < 5) setTips((prev) => [...prev, '']);
  }

  function removeTip(i: number) {
    setTips((prev) => prev.filter((_, idx) => idx !== i));
  }

  async function submit() {
    if (!recipient.trim()) { setError('Please name the recipient.'); return; }
    if (!from) { setError('Please choose a start date.'); return; }
    if (!to) { setError('Please choose an end date.'); return; }
    if (from > to) { setError('The start date must be on or before the end date.'); return; }
    if (!progress.trim()) { setError('Please describe the client\'s progress.'); return; }
    setError(null);
    setBusy(true);
    try {
      await onExport({
        from,
        to,
        recipient: recipient.trim(),
        progress: progress.trim(),
        tips: tips.map((t) => t.trim()).filter(Boolean),
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not generate the document.');
      setBusy(false);
    }
  }

  return (
    <DocumentDialog title={`Parent summary — ${clientName}`} onClose={onClose}>
      <div className="space-y-5">
        <p className="text-[11.5px] text-[var(--desk-text-muted)] leading-relaxed">
          Sessions, attendance and assessment scores are filled in for you. No clinical notes are included.
        </p>

        <label className="block space-y-1.5">
          <span className="text-[11px] font-bold text-[var(--desk-text-body)]">Prepared for</span>
          <input
            type="text"
            aria-label="Prepared for"
            value={recipient}
            onChange={(e) => setRecipient(e.target.value)}
            placeholder="e.g. Mrs. Adebayo, parent"
            className={inputClass}
          />
        </label>

        <div className="grid grid-cols-2 gap-3">
          <label className="block space-y-1">
            <span className="text-[11px] font-bold text-[var(--desk-text-body)]">From</span>
            <input
              type="date"
              aria-label="From"
              max={to || undefined}
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              className={inputClass}
            />
          </label>
          <label className="block space-y-1">
            <span className="text-[11px] font-bold text-[var(--desk-text-body)]">To</span>
            <input
              type="date"
              aria-label="To"
              min={from || undefined}
              value={to}
              onChange={(e) => setTo(e.target.value)}
              className={inputClass}
            />
          </label>
        </div>

        <label className="block space-y-1.5">
          <span className="text-[11px] font-bold text-[var(--desk-text-body)]">Progress</span>
          <textarea
            aria-label="Progress"
            rows={4}
            value={progress}
            onChange={(e) => setProgress(e.target.value)}
            placeholder="How the client is doing overall"
            className="w-full px-3 py-2 rounded-[12px] bg-[var(--desk-surface)] border border-[var(--desk-border)] text-[13px] text-[var(--desk-text)] outline-none resize-none"
          />
        </label>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-[var(--desk-text-body)]">How you can help at home</span>
            {tips.length < 5 ? (
              <button
                type="button"
                onClick={addTip}
                className="h-[30px] px-2.5 rounded-[8px] border border-dashed border-[var(--desk-pine-300)] text-[11px] font-bold text-[var(--desk-pine-600)] inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="h-3 w-3" /> Add tip
              </button>
            ) : null}
          </div>
          <p className="text-[11px] text-[var(--desk-text-muted)]">Up to 5 short, practical ideas.</p>
          {tips.map((tip, i) => (
            <div key={i} className="flex items-center gap-2">
              <input
                type="text"
                aria-label={`Tip ${i + 1}`}
                value={tip}
                onChange={(e) => updateTip(i, e.target.value)}
                placeholder={`e.g. Spend 10 minutes a day doing the breathing exercises`}
                className="flex-1 h-[40px] px-3 rounded-[12px] bg-[var(--desk-surface)] border border-[var(--desk-border)] text-[13px] text-[var(--desk-text)] outline-none"
              />
              {tips.length > 1 ? (
                <button
                  type="button"
                  aria-label={`Remove tip ${i + 1}`}
                  onClick={() => removeTip(i)}
                  className="h-[40px] w-8 flex items-center justify-center rounded-[8px] text-[var(--desk-text-muted)] hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              ) : (
                <div className="w-8" />
              )}
            </div>
          ))}
        </div>

        {error ? (
          <div role="alert" className="rounded-[12px] bg-[var(--desk-danger-bg)] px-3 py-2 text-[12.5px] text-[var(--desk-danger)] font-medium">
            {error}
          </div>
        ) : null}

        <button
          type="button"
          onClick={submit}
          disabled={busy}
          className="w-full h-[44px] rounded-[12px] text-white text-[13px] font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
          style={{ backgroundColor: primaryColor }}
        >
          {busy ? <span className="h-4 w-4 rounded-full border-2 border-white/30 border-t-white animate-spin" /> : null}
          {busy ? 'Preparing…' : 'Download PDF'}
        </button>
      </div>
    </DocumentDialog>
  );
}
