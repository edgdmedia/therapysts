import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button, Card, Page, PageHeader, SkeletonRows, useToast } from '@therapysts/ui';
import { api } from '../../utils/apiClient';
import { useAuth } from '../../context/AuthContext';

type Row = {
  bookingId: string;
  profileId: string;
  practiceName: string;
  serviceTitle: string;
  clientName: string;
  startsAt: string;
  endsAt: string;
  status: string;
  format: string;
};

type Hours = { profileId: string; practiceName: string; sessionLengthMinutes: number; times: { weekday: number; start: string; overlapsWith: string | null }[] };
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const clock = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
};

const TZ = 'Africa/Lagos';
const dayKey = (iso: string) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date(iso));
const dayTitle = (key: string) =>
  new Intl.DateTimeFormat('en-GB', { timeZone: TZ, weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(`${key}T12:00:00+01:00`));
const time = (iso: string) => new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: 'numeric', minute: '2-digit', hour12: true }).format(new Date(iso));
const addDays = (key: string, n: number) => {
  const d = new Date(`${key}T12:00:00+01:00`);
  d.setUTCDate(d.getUTCDate() + n);
  return dayKey(d.toISOString());
};

/**
 * Clinic teams: everything I'm booked for this week, in every practice I
 * work at, in one list. Each practice keeps its own records; opening a
 * session from another practice switches to that practice first.
 */
export function MyWeekPage() {
  const { profile, switchPractice } = useAuth();
  const toast = useToast();
  const [start, setStart] = useState(() => dayKey(new Date().toISOString()));
  const [rows, setRows] = useState<Row[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [hours, setHours] = useState<Hours[] | null>(null);

  useEffect(() => {
    api.get<Hours[]>('/v1/consult/me/hours-across-practices').then((h) => setHours(Array.isArray(h) ? h : [])).catch(() => setHours([]));
  }, []);

  useEffect(() => {
    let live = true;
    setRows(null);
    setFailed(false);
    api
      .get<Row[]>(`/v1/consult/me/across-practices?from=${start}&days=7`)
      .then((r) => live && setRows(Array.isArray(r) ? r : []))
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [start]);

  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(start, i)), [start]);
  const practices = new Set((rows ?? []).map((r) => r.practiceName));

  const goTo = async (profileId: string, practiceName: string, path: string) => {
    if (profileId === profile?.id) return void window.location.assign(path);
    try {
      await switchPractice(profileId);
      window.location.assign(path);
    } catch {
      toast.error(`We couldn't open ${practiceName}. Please try again.`);
    }
  };

  const open = async (r: Row) => {
    try {
      await switchPractice(r.profileId);
      window.location.assign(`/dashboard/sessions/${r.bookingId}`);
    } catch {
      toast.error(`We couldn't open ${r.practiceName}. Please try again.`);
    }
  };

  return (
    <Page
      size="narrow"
      header={
        <PageHeader
          eyebrow="All practices"
          title="My week"
          actions={
            <>
              <Button variant="secondary" onClick={() => setStart(addDays(start, -7))}>Previous week</Button>
              <Button variant="secondary" onClick={() => setStart(addDays(start, 7))}>Next week</Button>
            </>
          }
        />
      }
    >
      <p className="m-0 text-[14px] text-[var(--desk-text-muted)]">
        Your sessions in every practice you work at, from {dayTitle(start)}.
        {rows && practices.size > 1 ? ` ${practices.size} practices this week.` : ''}
      </p>
      {failed ? (
        <Card>
          <p className="m-0 text-[14px]">We couldn't load your week. Please refresh.</p>
        </Card>
      ) : rows === null ? (
        <SkeletonRows rows={5} />
      ) : (
        days.map((key) => {
          const today = rows.filter((r) => dayKey(r.startsAt) === key);
          return (
            <section key={key} aria-labelledby={`day-${key}`} className="flex flex-col gap-2">
              <h2 id={`day-${key}`} className="m-0 text-[14px] font-bold text-[var(--desk-text)]">{dayTitle(key)}</h2>
              {today.length === 0 ? (
                <p className="m-0 text-[13px] text-[var(--desk-text-subtle)]">No sessions.</p>
              ) : (
                <ul className="list-none m-0 p-0 flex flex-col gap-2">
                  {today.map((r) => {
                    const here = r.profileId === profile?.id;
                    return (
                      <li key={r.bookingId} className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-[14px] border border-[var(--desk-border)] bg-[var(--desk-card)] px-4 py-3">
                        <span className="w-[150px] shrink-0 text-[14px] font-bold text-[var(--desk-text)]">
                          {time(r.startsAt)} – {time(r.endsAt)}
                        </span>
                        <span className="min-w-0 flex-1 flex flex-col">
                          <span className="text-[14px] font-semibold text-[var(--desk-text)]">{r.clientName}</span>
                          <span className="text-[12.5px] text-[var(--desk-text-muted)]">
                            {r.serviceTitle} · {r.format === 'IN_PERSON' ? 'In person' : 'Online'}
                          </span>
                        </span>
                        <span className="rounded-full bg-[var(--desk-pine-100)] text-[var(--desk-pine-700,#1E3F7A)] px-2.5 py-0.5 text-[12px] font-bold">{r.practiceName}</span>
                        {here ? (
                          <Link to={`/dashboard/sessions/${r.bookingId}`} className="text-[13px] font-bold text-[var(--desk-pine-600)] hover:underline">
                            Open<span className="sr-only">: {r.clientName} at {time(r.startsAt)}</span>
                          </Link>
                        ) : (
                          <button type="button" onClick={() => void open(r)} className="text-[13px] font-bold text-[var(--desk-pine-600)] hover:underline cursor-pointer">
                            Open in {r.practiceName}<span className="sr-only">: {r.clientName} at {time(r.startsAt)}</span>
                          </button>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          );
        })
      )}
      {hours && hours.length > 1 ? (
        <section aria-labelledby="my-hours" className="flex flex-col gap-3 pt-3">
          <h2 id="my-hours" className="m-0 text-[17px] font-bold text-[var(--desk-text)]">My working hours</h2>
          <p className="m-0 text-[13.5px] text-[var(--desk-text-muted)]">
            Each practice keeps its own hours, and hours that overlap another practice can't be saved. A time booked at one practice is never offered at another.
          </p>
          {hours.map((h) => {
            const overlaps = h.times.filter((t) => t.overlapsWith);
            return (
              <Card key={h.profileId}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="m-0 text-[15px] font-bold text-[var(--desk-text)]">{h.practiceName}</h3>
                  <button
                    type="button"
                    onClick={() => void goTo(h.profileId, h.practiceName, '/dashboard/settings/availability')}
                    className="text-[13px] font-bold text-[var(--desk-pine-600)] hover:underline cursor-pointer"
                  >
                    Edit hours<span className="sr-only"> at {h.practiceName}</span>
                  </button>
                </div>
                {h.times.length === 0 ? (
                  <p className="m-0 mt-2 text-[13px] text-[var(--desk-text-subtle)]">No working hours set.</p>
                ) : (
                  <dl className="m-0 mt-2 grid gap-1.5" style={{ gridTemplateColumns: 'max-content 1fr' }}>
                    {WEEKDAYS.map((d, i) => {
                      const day = h.times.filter((t) => t.weekday === i);
                      return day.length ? (
                        <div key={d} className="contents">
                          <dt className="text-[13px] font-bold text-[var(--desk-text-muted)] pr-4">{d}</dt>
                          <dd className="m-0 flex flex-wrap gap-1.5">
                            {day.map((t) => (
                              <span
                                key={t.start}
                                className={`rounded-full px-2.5 py-0.5 text-[12.5px] font-semibold ${t.overlapsWith ? 'bg-[var(--desk-warning-bg,#FFF4E0)] text-[var(--desk-warning-text,#8A4B00)] border border-[var(--desk-warning-border,#F2C98A)]' : 'bg-[var(--desk-surface-alt)] text-[var(--desk-text)]'}`}
                              >
                                {clock(t.start)}
                                {t.overlapsWith ? <span className="sr-only"> overlaps {t.overlapsWith}</span> : null}
                              </span>
                            ))}
                          </dd>
                        </div>
                      ) : null;
                    })}
                  </dl>
                )}
                {overlaps.length ? (
                  <p className="m-0 mt-2.5 text-[13px] text-[var(--desk-warning-text,#8A4B00)]">
                    {overlaps.length === 1 ? '1 time overlaps' : `${overlaps.length} times overlap`} your hours at {[...new Set(overlaps.map((t) => t.overlapsWith))].join(', ')}. Change one of them: until you do, saving hours at either practice is refused.
                  </p>
                ) : null}
              </Card>
            );
          })}
        </section>
      ) : null}
    </Page>
  );
}
