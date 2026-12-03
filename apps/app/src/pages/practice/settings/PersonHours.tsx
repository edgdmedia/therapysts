import { useEffect, useState } from 'react';
import { Plus, Save, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button, Card, Eyebrow, SkeletonRows, useToast } from '@therapysts/ui';
import { api } from '../../../utils/apiClient';

type Format = 'ONLINE' | 'IN_PERSON';
type Practice = {
  tenantId: string;
  profileId: string;
  name: string;
  cancellationHours: number;
  sessionLengthMinutes: number;
  gapMinutes: number;
  offersOnline: boolean;
  offersInPerson: boolean;
  locations: { id: string; name: string }[];
};
type Block = { weekday: number; start: string; end: string; tenantId: string | null; formats: Format[]; locationId: string | null };
type Payload = { practices: Practice[]; hours: Block[] };

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const ANY = '';
const field = 'h-[36px] px-2 rounded-[10px] border border-[var(--desk-border)] bg-[var(--desk-surface)] text-[13px] font-bold';

/**
 * Availability, All practices (docs/plans/2026-12-03-all-practices-view.md,
 * decision 4): one diary per person, every practice's hours in one week. A
 * block is open to any practice (online) or kept for one practice. A time
 * booked anywhere is offered nowhere else. Each practice's own booking rules
 * are shown, to change there.
 */
export function PersonHours() {
  const toast = useToast();
  const [data, setData] = useState<Payload | null>(null);
  const [blocks, setBlocks] = useState<Block[]>([]);
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api
      .get<Payload>('/v1/consult/me/hours')
      .then((d) => {
        setData(d);
        setBlocks(d.hours);
      })
      .catch(() => setFailed(true));
  }, []);

  const practiceOf = (b: Block) => data?.practices.find((p) => p.tenantId === b.tenantId) ?? null;
  const update = (i: number, change: Partial<Block>) => setBlocks((all) => all.map((b, j) => (j === i ? { ...b, ...change } : b)));
  const add = (weekday: number) => setBlocks((all) => [...all, { weekday, start: '09:00', end: '13:00', tenantId: null, formats: ['ONLINE'], locationId: null }]);
  const remove = (i: number) => setBlocks((all) => all.filter((_, j) => j !== i));

  const setWhere = (i: number, tenantId: string) => {
    const p = data?.practices.find((x) => x.tenantId === tenantId);
    // "Any practice" is online only; a practice keeps only what it allows.
    update(i, { tenantId: tenantId || null, formats: p && !p.offersOnline ? ['IN_PERSON'] : ['ONLINE'], locationId: null });
  };
  const toggleFormat = (i: number, f: Format) => {
    const b = blocks[i];
    const formats = b.formats.includes(f) ? b.formats.filter((x) => x !== f) : [...b.formats, f];
    update(i, { formats, locationId: formats.includes('IN_PERSON') ? b.locationId ?? practiceOf(b)?.locations[0]?.id ?? null : null });
  };

  const save = async () => {
    setSaving(true);
    try {
      const d = await api.put<Payload>('/v1/consult/me/hours', { hours: blocks });
      setData(d);
      setBlocks(d.hours);
      toast.success('Hours saved. Open times updated at every practice; booked sessions stay as they are.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not save your hours');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <Card padding="p-5" className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <Eyebrow>WEEKLY HOURS, ALL PRACTICES</Eyebrow>
            <p className="mt-1 mb-0 text-[13px] text-[var(--desk-text-muted)]">
              Hours for <strong>any practice</strong> are online and can be booked by any of them; hours for one practice can only be booked there.
              A time booked at one practice is never offered at another.
            </p>
          </div>
          <Button onClick={() => void save()} disabled={!data || saving}>
            <Save className="h-4 w-4" aria-hidden="true" /> {saving ? 'Saving…' : 'Save hours'}
          </Button>
        </div>
      {failed ? (
        <Card>
          <p className="m-0 text-[14px]">We couldn't load your hours. Please refresh.</p>
        </Card>
      ) : !data ? (
        <SkeletonRows rows={6} />
      ) : (
        DAYS.map((day, weekday) => {
          const today = blocks.map((b, i) => ({ b, i })).filter(({ b }) => b.weekday === weekday);
          return (
            <section key={day} aria-labelledby={`day-${weekday}`} className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <h2 id={`day-${weekday}`} className="m-0 text-[14px] font-bold text-[var(--desk-text)]">{day}</h2>
                <Button variant="secondary" onClick={() => add(weekday)}>
                  <Plus className="h-4 w-4" aria-hidden="true" /> Add hours<span className="sr-only"> on {day}</span>
                </Button>
              </div>
              {today.length === 0 ? <p className="m-0 text-[13px] text-[var(--desk-text-subtle)]">Not working.</p> : null}
              {today.map(({ b, i }) => {
                const p = practiceOf(b);
                const label = `${day} ${b.start}`;
                return (
                  <div key={i} className="flex flex-wrap items-center gap-2 rounded-[14px] border border-[var(--desk-border)] bg-[var(--desk-card)] px-3 py-2.5">
                    <input type="time" aria-label={`${label} from`} value={b.start} onChange={(e) => update(i, { start: e.target.value })} className={field} />
                    <span aria-hidden="true">–</span>
                    <input type="time" aria-label={`${label} until`} value={b.end} onChange={(e) => update(i, { end: e.target.value })} className={field} />
                    <select aria-label={`${label} where`} value={b.tenantId ?? ANY} onChange={(e) => setWhere(i, e.target.value)} className={field}>
                      <option value={ANY}>Any practice (online)</option>
                      {data.practices.map((x) => (
                        <option key={x.tenantId} value={x.tenantId}>
                          {x.name}
                        </option>
                      ))}
                    </select>
                    {p ? (
                      <>
                        {(['ONLINE', 'IN_PERSON'] as Format[])
                          .filter((f) => (f === 'ONLINE' ? p.offersOnline : p.offersInPerson && p.locations.length > 0))
                          .map((f) => (
                            <label key={f} className="inline-flex items-center gap-1.5 text-[13px] font-semibold">
                              <input type="checkbox" checked={b.formats.includes(f)} onChange={() => toggleFormat(i, f)} />
                              {f === 'ONLINE' ? 'Online' : 'In person'}
                            </label>
                          ))}
                        {b.formats.includes('IN_PERSON') ? (
                          <select aria-label={`${label} location`} value={b.locationId ?? ''} onChange={(e) => update(i, { locationId: e.target.value || null })} className={field}>
                            {p.locations.map((l) => (
                              <option key={l.id} value={l.id}>
                                {l.name}
                              </option>
                            ))}
                          </select>
                        ) : null}
                      </>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => remove(i)}
                      aria-label={`Remove ${label}`}
                      className="ml-auto h-[32px] w-[32px] inline-flex items-center justify-center rounded-[9px] text-[var(--desk-text-muted)] hover:bg-[var(--desk-surface-muted)] cursor-pointer"
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                );
              })}
            </section>
          );
        })
      )}
      </Card>
      {data ? (
        <Card padding="p-5" className="space-y-2">
          <Eyebrow>BOOKING RULES AT EACH PRACTICE</Eyebrow>
          <p className="m-0 text-[12.5px] text-[var(--desk-text-muted)]">Each practice splits your hours into its own sessions. Change these at that practice.</p>
          {data.practices.map((p) => (
            <div key={p.tenantId} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2 border-t border-[var(--desk-border-soft)] text-[13px]">
              <span className="font-bold text-[var(--desk-text)] min-w-[160px]">{p.name}</span>
              <span>{p.sessionLengthMinutes} min sessions</span>
              <span>{p.gapMinutes ? `${p.gapMinutes} min gap` : 'No gap'}</span>
              <span>{p.cancellationHours} hours notice</span>
              <Link to={`/dashboard/settings/availability?practice=${p.profileId}`} className="ml-auto font-bold text-[var(--desk-pine-600)] hover:underline">
                Change at {p.name}
              </Link>
            </div>
          ))}
        </Card>
      ) : null}
    </div>
  );
}
