import { useState } from 'react';
import { DocumentDialog, inputClass } from './DocumentDialog';
import { Plus, X } from 'lucide-react';

type GoalStatus = 'MET' | 'IN_PROGRESS' | 'NOT_STARTED';

interface Goal {
  id: string;
  text: string;
  status: GoalStatus;
}

const STATUS_OPTIONS: Array<{ value: GoalStatus; label: string }> = [
  { value: 'MET', label: 'Met' },
  { value: 'IN_PROGRESS', label: 'In progress' },
  { value: 'NOT_STARTED', label: 'Not started' },
];

interface CareSummaryDialogProps {
  clientId: string;
  clientName: string;
  primaryColor: string;
  onClose: () => void;
  onExport: (body: {
    reason: string;
    goals: Array<{ text: string; status: GoalStatus }>;
    standing: string;
  }) => Promise<void>;
}

export function CareSummaryDialog({ clientId, clientName, primaryColor, onClose, onExport }: CareSummaryDialogProps) {
  const [reason, setReason] = useState('');
  const [goals, setGoals] = useState<Goal[]>([{ id: '1', text: '', status: 'IN_PROGRESS' }]);
  const [standing, setStanding] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function addGoal() {
    setGoals((prev) => [...prev, { id: Date.now().toString(), text: '', status: 'IN_PROGRESS' }]);
  }

  function removeGoal(id: string) {
    setGoals((prev) => prev.filter((g) => g.id !== id));
  }

  function updateGoal(id: string, field: 'text' | 'status', value: string) {
    setGoals((prev) => prev.map((g) => (g.id === id ? { ...g, [field]: value } : g)));
  }

  async function submit() {
    const trimmedGoals = goals.filter((g) => g.text.trim());
    const reasonOk = reason.trim();
    const standingOk = standing.trim();
    if (!reasonOk) { setError('Please describe the reason for coming.'); return; }
    if (trimmedGoals.length === 0) { setError('Please add at least one goal.'); return; }
    if (!standingOk) { setError('Please describe where things stand.'); return; }
    setError(null);
    setBusy(true);
    try {
      await onExport({
        reason: reasonOk,
        goals: trimmedGoals.map((g) => ({ text: g.text.trim(), status: g.status })),
        standing: standingOk,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not generate the document.');
      setBusy(false);
    }
  }

  const selectClass = `${inputClass} appearance-none cursor-pointer bg-no-repeat`;
  const bgStyle = { backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%236b7280' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpolyline points='6 9 12 15 18 9'%3E%3C/polyline%3E%3C/svg%3E")`, backgroundPosition: 'right 10px center', backgroundSize: '14px', paddingRight: '32px' };

  return (
    <DocumentDialog title={`Summary of care — ${clientName}`} onClose={onClose}>
      <div className="space-y-5">
        <p className="text-[11.5px] text-[var(--desk-text-muted)] leading-relaxed">
          Sessions, attendance and assessment scores are filled in for you.
        </p>

        <label className="block space-y-1.5">
          <span className="text-[11px] font-bold text-[var(--desk-text-body)]">Reason for coming</span>
          <textarea
            aria-label="Reason for coming"
            rows={3}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g. Anxiety following a workplace change; referred by GP"
            className="w-full px-3 py-2 rounded-[12px] bg-[var(--desk-surface)] border border-[var(--desk-border)] text-[13px] text-[var(--desk-text)] outline-none resize-none"
          />
        </label>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-[var(--desk-text-body)]">Goals</span>
            <button
              type="button"
              onClick={addGoal}
              className="h-[30px] px-2.5 rounded-[8px] border border-dashed border-[var(--desk-pine-300)] text-[11px] font-bold text-[var(--desk-pine-600)] inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus className="h-3 w-3" /> Add goal
            </button>
          </div>
          {goals.map((goal) => (
            <div key={goal.id} className="flex items-start gap-2">
              <input
                type="text"
                aria-label="Goal"
                value={goal.text}
                onChange={(e) => updateGoal(goal.id, 'text', e.target.value)}
                placeholder="What the client wants to work towards"
                className="flex-1 h-[40px] px-3 rounded-[12px] bg-[var(--desk-surface)] border border-[var(--desk-border)] text-[13px] text-[var(--desk-text)] outline-none"
              />
              <select
                aria-label="Status"
                value={goal.status}
                onChange={(e) => updateGoal(goal.id, 'status', e.target.value as GoalStatus)}
                className={selectClass}
                style={bgStyle}
              >
                {STATUS_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
              {goals.length > 1 ? (
                <button
                  type="button"
                  aria-label="Remove goal"
                  onClick={() => removeGoal(goal.id)}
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

        <label className="block space-y-1.5">
          <span className="text-[11px] font-bold text-[var(--desk-text-body)]">Where things stand</span>
          <textarea
            aria-label="Where things stand"
            rows={3}
            value={standing}
            onChange={(e) => setStanding(e.target.value)}
            placeholder="Overall progress, current presentation and any concerns"
            className="w-full px-3 py-2 rounded-[12px] bg-[var(--desk-surface)] border border-[var(--desk-border)] text-[13px] text-[var(--desk-text)] outline-none resize-none"
          />
        </label>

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
