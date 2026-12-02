import { useState } from 'react';
import { DocumentDialog, inputClass } from './DocumentDialog';

interface HoursExportDialogProps {
  /** The earliest entry date to default 'From' to. */
  defaultFrom: string;
  /** Today's date, default for 'To'. */
  today: string;
  /** Whether client names should default to full names. */
  defaultFullNames: boolean;
  onClose: () => void;
  onExportPDF: (params: {
    from: string;
    to: string;
    detail: 'minimal' | 'detailed';
    names: 'initials' | 'full';
  }) => Promise<void>;
}

const today2 = new Date().toISOString().slice(0, 10);

export function HoursExportDialog({
  defaultFrom,
  defaultFullNames,
  onClose,
  onExportPDF,
}: HoursExportDialogProps) {
  const [from, setFrom] = useState(defaultFrom);
  const [to, setTo] = useState(today2);
  const [detail, setDetail] = useState<'minimal' | 'detailed'>('minimal');
  const [names, setNames] = useState<'initials' | 'full'>(defaultFullNames ? 'full' : 'initials');
  const [busy, setBusy] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);

  const validate = (): boolean => {
    if (!from || !to) {
      setPdfError('Please choose both dates.');
      return false;
    }
    if (from > to) {
      setPdfError('The start date must be on or before the end date.');
      return false;
    }
    return true;
  };

  async function downloadPDF() {
    setPdfError(null);
    if (!validate()) return;
    setBusy(true);
    try {
      await onExportPDF({ from, to, detail, names });
      onClose();
    } catch (err) {
      setPdfError(err instanceof Error ? err.message : 'Download failed');
      setBusy(false);
    }
  }

  const radioClass = (checked: boolean) =>
    `flex items-start gap-2 p-2.5 rounded-[10px] border cursor-pointer text-[13px] ${
      checked
        ? 'border-[var(--desk-pine-600)] bg-[var(--desk-surface-alt)] text-[var(--desk-text)]'
        : 'border-[var(--desk-border)] text-[var(--desk-text-body)]'
    }`;

  return (
    <DocumentDialog title="Export hours log" onClose={onClose}>
      <div className="space-y-5">
        {/* Dates */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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

        {/* Detail */}
        <fieldset className="space-y-2">
          <legend className="text-[11px] font-bold text-[var(--desk-text-body)]">Detail</legend>
          <label className={radioClass(detail === 'minimal')}>
            <input
              type="radio"
              name="detail"
              value="minimal"
              checked={detail === 'minimal'}
              onChange={() => setDetail('minimal')}
            />
            <span>Minimal — totals and entries without session notes</span>
          </label>
          <label className={radioClass(detail === 'detailed')}>
            <input
              type="radio"
              name="detail"
              value="detailed"
              checked={detail === 'detailed'}
              onChange={() => setDetail('detailed')}
            />
            <span>
              <span>With signed session notes</span>
              <span className="block text-[11.5px] text-[var(--desk-text-muted)] mt-0.5">
                Session notes are confidential. The export is recorded.
              </span>
            </span>
          </label>
        </fieldset>

        {/* Client names */}
        <fieldset className="space-y-2">
          <legend className="text-[11px] font-bold text-[var(--desk-text-body)]">Client names</legend>
          <label className={radioClass(names === 'initials')}>
            <input type="radio" name="names" value="initials" checked={names === 'initials'} onChange={() => setNames('initials')} />
            <span>Initials</span>
          </label>
          <label className={radioClass(names === 'full')}>
            <input type="radio" name="names" value="full" checked={names === 'full'} onChange={() => setNames('full')} />
            <span>Full names</span>
          </label>
        </fieldset>

        {pdfError ? (
          <div role="alert" className="rounded-[12px] bg-[var(--desk-danger-bg)] px-3 py-2 text-[12.5px] text-[var(--desk-danger)] font-medium">
            {pdfError}
          </div>
        ) : null}

        <button
          type="button"
          onClick={downloadPDF}
          disabled={busy}
          className="w-full h-[44px] rounded-[12px] bg-[var(--desk-pine-600)] text-white text-[13px] font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
        >
          {busy ? <span className="h-4 w-4 rounded-full border-2 border-white/30 border-t-white animate-spin" /> : null}
          {busy ? 'Preparing…' : 'Download PDF'}
        </button>
      </div>
    </DocumentDialog>
  );
}
