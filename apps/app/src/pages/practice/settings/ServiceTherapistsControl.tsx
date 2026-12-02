import React, { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { useToast } from '@therapysts/ui';
import { api } from '../../../utils/apiClient';

/**
 * A therapist of this practice, as the roster loads them, for the "who offers
 * this" picker. `id` is the profile id the API's `ConsultServiceTherapist`
 * rows are keyed by.
 */
export interface PracticeTherapist {
  id: string;
  name: string;
  title: string;
  initials: string;
  /** Roster status: an inactive therapist keeps their rows but takes no bookings. */
  active: boolean;
}

/**
 * "Everyone", or the names of the chosen therapists — the small line on each
 * service. A chosen id the roster no longer lists still has to be said: the
 * service really is narrowed to someone who has gone.
 */
export function offeringSummary(
  therapistIds: string[] | null | undefined,
  therapists: PracticeTherapist[] | null,
): string {
  if (!therapistIds || therapistIds.length === 0) return 'Everyone';
  if (!therapists) return `${therapistIds.length} ${therapistIds.length === 1 ? 'therapist' : 'therapists'}`;
  const names = new Map(therapists.map((t) => [t.id, t.name]));
  return therapistIds.map((id) => names.get(id) ?? 'Former therapist').join(', ');
}

/** What the choice means for the client, spelled out under the list. */
function offeringNote(chosen: boolean, count: number): string {
  if (!chosen) return 'Any bookable therapist at your practice can take this service.';
  if (count === 0) return 'Choose at least one therapist, or offer it to everyone.';
  if (count === 1) return 'One therapist: clients go straight to their times.';
  return `${count} therapists: clients choose one when they book.`;
}

const choiceCls = (on: boolean) =>
  `flex items-start gap-2.5 rounded-[12px] border px-3 py-2.5 cursor-pointer transition-colors ${
    on ? 'border-[var(--desk-border-strong)] bg-[var(--desk-surface)]' : 'border-[var(--desk-border)] bg-white'
  }`;

/**
 * Who offers one service: everyone in the practice (the default, and what a
 * service with no rows means to the API), or a chosen list of therapists.
 *
 * Only clinics with two or more therapists get this — a solo practice has one
 * answer, so the page stays as it was for them (see `ServicesSettingsPage`).
 */
export function ServiceTherapistsControl({
  serviceId,
  therapistIds,
  therapists,
  onSaved,
}: {
  serviceId: string;
  /** null (or absent) — every therapist in the practice offers it. */
  therapistIds: string[] | null | undefined;
  therapists: PracticeTherapist[];
  onSaved: (serviceId: string, therapistIds: string[] | null) => void;
}) {
  const toast = useToast();
  const saved = therapistIds ?? null;
  const [chosen, setChosen] = useState(saved !== null);
  const [selected, setSelected] = useState<string[]>(saved ?? []);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Another save, or the roster being re-read: show what the practice has.
  const savedKey = saved ? saved.join(',') : '';
  useEffect(() => {
    setChosen(saved !== null);
    setSelected(saved ?? []);
    // Only the saved value resyncs the draft; typing stays local.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [savedKey]);

  function toggle(id: string) {
    setError(null);
    setSelected((current) => (current.includes(id) ? current.filter((x) => x !== id) : [...current, id]));
  }

  function reset() {
    setChosen(saved !== null);
    setSelected(saved ?? []);
    setError(null);
  }

  const dirty = chosen !== (saved !== null) || selected.slice().sort().join(',') !== (saved ?? []).slice().sort().join(',');
  const nothingChosen = chosen && selected.length === 0;

  async function save() {
    setSaving(true);
    setError(null);
    try {
      // "Everyone" is an empty list: the API stores no rows and answers null.
      const result = await api.put<{ therapistIds: string[] | null }>(
        `/v1/consult/services/${serviceId}/therapists`,
        { therapistIds: chosen ? selected : [] },
      );
      const next = result?.therapistIds ?? null;
      setChosen(next !== null);
      setSelected(next ?? []);
      onSaved(serviceId, next);
      toast.success('Who offers this updated');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Could not save who offers this service.';
      setError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  }

  const everyoneId = `who-offers-${serviceId}-everyone`;
  const chosenId = `who-offers-${serviceId}-chosen`;

  return (
    <fieldset className="mt-3 w-full min-w-0 border-t border-[var(--desk-border)] pt-3">
      <legend className="text-[11.5px] font-bold text-[var(--desk-text-body)]">Who offers this</legend>
      <div className="mt-2 grid gap-2 sm:grid-cols-2">
        <label htmlFor={everyoneId} className={choiceCls(!chosen)}>
          <input
            id={everyoneId}
            type="radio"
            name={`who-offers-${serviceId}`}
            value="everyone"
            checked={!chosen}
            disabled={saving}
            onChange={() => { setChosen(false); setError(null); }}
            className="mt-0.5 shrink-0"
          />
          <span className="min-w-0">
            <span className="block text-[12.5px] font-bold text-[var(--desk-text)]">Everyone in the practice</span>
            <span className="block text-[11px] text-[var(--desk-text-muted)]">Any bookable therapist takes it</span>
          </span>
        </label>
        <label htmlFor={chosenId} className={choiceCls(chosen)}>
          <input
            id={chosenId}
            type="radio"
            name={`who-offers-${serviceId}`}
            value="chosen"
            checked={chosen}
            disabled={saving}
            onChange={() => { setChosen(true); setError(null); }}
            className="mt-0.5 shrink-0"
          />
          <span className="min-w-0">
            <span className="block text-[12.5px] font-bold text-[var(--desk-text)]">Chosen therapists</span>
            <span className="block text-[11px] text-[var(--desk-text-muted)]">Only the ones you tick</span>
          </span>
        </label>
      </div>

      {chosen ? (
        // No "no weekly hours yet" chip here on purpose: nothing this page loads
        // carries another therapist's weekly pattern (only the signed-in
        // therapist's own availability has it), and inventing a request for the
        // whole roster would be a new endpoint, not a chip.
        <div role="group" aria-label="Therapists in your practice" className="mt-2.5 space-y-1.5">
          {therapists.map((t) => {
            const boxId = `service-${serviceId}-therapist-${t.id}`;
            const on = selected.includes(t.id);
            return (
              <label
                key={t.id}
                htmlFor={boxId}
                className={`flex items-center gap-2.5 rounded-[12px] border px-2.5 py-2 cursor-pointer ${
                  on ? 'border-[var(--desk-border-strong)] bg-[var(--desk-surface)]' : 'border-[var(--desk-border)] bg-white'
                }`}
              >
                <input
                  id={boxId}
                  type="checkbox"
                  checked={on}
                  disabled={saving}
                  onChange={() => toggle(t.id)}
                  className="shrink-0"
                />
                <span
                  aria-hidden="true"
                  className="h-[30px] w-[30px] shrink-0 rounded-[10px] bg-[var(--desk-surface-muted)] text-[var(--desk-pine-600)] border border-[var(--desk-border)] font-extrabold text-[11.5px] flex items-center justify-center"
                >
                  {t.initials}
                </span>
                <span className="min-w-0">
                  <span className="block text-[12.5px] font-bold text-[var(--desk-text)] truncate">{t.name}</span>
                  <span className="block text-[11px] text-[var(--desk-text-muted)] truncate">{t.title}</span>
                </span>
                {!t.active ? (
                  <span className="ml-auto shrink-0 text-[9px] font-black uppercase tracking-[0.06em] text-amber-700 bg-amber-50 border border-amber-200 rounded-full px-2 py-0.5">
                    Not active
                  </span>
                ) : null}
              </label>
            );
          })}
        </div>
      ) : null}

      <p
        role="status"
        className={`mt-2 text-[11.5px] font-medium ${nothingChosen ? 'text-amber-700' : 'text-[var(--desk-text-muted)]'}`}
      >
        {offeringNote(chosen, selected.length)}
      </p>

      {error ? (
        <div role="alert" className="mt-2 rounded-[14px] border border-rose-200 bg-rose-50 px-3 py-2 text-[12px] font-medium text-rose-700">
          {error}
        </div>
      ) : null}

      {dirty ? (
        <div className="mt-2.5 flex items-center gap-2">
          <button
            type="button"
            onClick={() => void save()}
            disabled={saving || nothingChosen}
            className="h-[36px] px-3.5 rounded-[11px] bg-[var(--desk-pine-600)] text-white text-[12px] font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
            {saving ? 'Saving…' : 'Save'}
          </button>
          <button
            type="button"
            onClick={reset}
            disabled={saving}
            className="h-[36px] px-3.5 rounded-[11px] border border-[var(--desk-border)] bg-white text-[12px] font-bold text-[var(--desk-text-body)] cursor-pointer disabled:opacity-60"
          >
            Cancel
          </button>
        </div>
      ) : null}
    </fieldset>
  );
}
