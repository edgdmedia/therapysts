import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Card, Eyebrow, Page, PageHeader, SkeletonRows } from '@therapysts/ui';
import { api } from '../../utils/apiClient';
import { cachedPractices, loadPractices, type MyPractice } from '../../components/shell/practiceList';

/** A row of GET /v1/consult/me/sessions: my own session, at any of my practices. */
export interface AllPracticesSessionRow {
  id: string;
  startsAt: string;
  endsAt: string;
  status: string;
  client: { id: string; name: string };
  serviceTitle: string;
  practice: { profileId: string; name: string };
}

type PracticeCount = { profileId: string; name: string; count: number };

const ZONE = 'Africa/Lagos';
const WEEK_MS = 7 * 86_400_000;

/** HH:mm in the practice's home time zone. */
const clock = (iso: string) =>
  new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: ZONE });

/** Weekday, date and time for a day that is not today. */
const whenAhead = (iso: string) =>
  new Date(iso).toLocaleString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone: ZONE,
  });

/** The calendar day in Lagos as YYYY-MM-DD, so days compare as text. */
const lagosDay = (d: Date) =>
  new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone: ZONE }).format(d);

const rowTime = 'w-[130px] shrink-0 text-[13px] font-bold text-[var(--desk-text-muted)] tabular-nums whitespace-nowrap';
const rowPractice = 'shrink-0 text-[12px] font-semibold text-[var(--desk-text-subtle)] whitespace-nowrap';

/**
 * Today, across practices (docs/plans/2026-12-03-all-practices-view.md, the
 * practice switcher): the page a therapist in two or more practices lands on.
 * It lists their own upcoming sessions at every practice, never other
 * practitioners' sessions. Each row names its practice, and opening one
 * switches to that practice in the same step (decision 5).
 */
export function AllPracticesToday() {
  const [rows, setRows] = useState<AllPracticesSessionRow[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [mine, setMine] = useState<MyPractice[]>(() => cachedPractices());
  useEffect(() => {
    loadPractices().then(setMine).catch(() => undefined);
  }, []);

  useEffect(() => {
    let cancelled = false;
    api
      .get<AllPracticesSessionRow[]>('/v1/consult/me/sessions?status=upcoming')
      .then((r) => {
        if (!cancelled) setRows(r);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const now = new Date();
  const todayKey = lagosDay(now);
  const today = (rows ?? []).filter((r) => lagosDay(new Date(r.startsAt)) === todayKey);
  const ahead = (rows ?? []).filter((r) => lagosDay(new Date(r.startsAt)) > todayKey).slice(0, 10);

  // One line per practice I work at, quiet ones included, with my sessions
  // there in the next 7 days.
  const weekEnd = now.getTime() + WEEK_MS;
  const practices: PracticeCount[] = mine.map((p) => ({ profileId: p.profileId, name: p.name, count: 0 }));
  for (const r of rows ?? []) {
    if (new Date(r.startsAt).getTime() > weekEnd) continue;
    const known = practices.find((p) => p.profileId === r.practice.profileId);
    if (known) known.count += 1;
    else practices.push({ profileId: r.practice.profileId, name: r.practice.name, count: 1 });
  }

  return (
    <Page header={<PageHeader eyebrow="ALL PRACTICES" title="Today" />}>
      {failed ? (
        <Card>
          <p className="m-0 text-[14px] text-[var(--desk-text)]">We couldn't load your sessions. Please refresh.</p>
        </Card>
      ) : rows === null ? (
        <Card padding="p-5">
          <SkeletonRows rows={5} />
        </Card>
      ) : (
        <div className="space-y-5">
          <section className="space-y-2">
            <Eyebrow>TODAY</Eyebrow>
            <Card padding="p-5">
              {today.length === 0 ? (
                <p className="m-0 text-[13px] text-[var(--desk-text-subtle)]">No sessions today.</p>
              ) : (
                today.map((r) => (
                  <Link
                    key={r.id}
                    to={`/dashboard/sessions/${r.id}?practice=${r.practice.profileId}`}
                    className="group flex items-center gap-4 py-2.5 border-t border-[var(--desk-border-soft)] first:border-t-0"
                  >
                    <span className={rowTime}>{clock(r.startsAt)}</span>
                    <span className="flex-1 min-w-0">
                      <span className="block text-[13.5px] font-bold text-[var(--desk-text)] truncate group-hover:underline">
                        {r.client.name}
                      </span>
                      <span className="block text-[12px] text-[var(--desk-text-muted)] truncate">{r.serviceTitle}</span>
                    </span>
                    <span className={rowPractice}>{r.practice.name}</span>
                  </Link>
                ))
              )}
            </Card>
          </section>

          <section className="space-y-2">
            <Eyebrow>COMING UP</Eyebrow>
            <Card padding="p-5">
              {ahead.length === 0 ? (
                <p className="m-0 text-[13px] text-[var(--desk-text-subtle)]">Nothing booked yet.</p>
              ) : (
                ahead.map((r) => (
                  <Link
                    key={r.id}
                    to={`/dashboard/sessions/${r.id}?practice=${r.practice.profileId}`}
                    className="group flex items-center gap-4 py-2.5 border-t border-[var(--desk-border-soft)] first:border-t-0"
                  >
                    <span className={rowTime}>{whenAhead(r.startsAt)}</span>
                    <span className="flex-1 min-w-0">
                      <span className="block text-[13.5px] font-bold text-[var(--desk-text)] truncate group-hover:underline">
                        {r.client.name}
                      </span>
                      <span className="block text-[12px] text-[var(--desk-text-muted)] truncate">{r.serviceTitle}</span>
                    </span>
                    <span className={rowPractice}>{r.practice.name}</span>
                  </Link>
                ))
              )}
            </Card>
          </section>

          {practices.length > 0 ? (
            <section className="space-y-2">
              <Eyebrow>BY PRACTICE</Eyebrow>
              <Card padding="p-5">
                {practices.map((p) => (
                  <div
                    key={p.profileId}
                    className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2.5 border-t border-[var(--desk-border-soft)] first:border-t-0 text-[13px]"
                  >
                    <span className="font-bold text-[var(--desk-text)]">{p.name}</span>
                    <span className="text-[var(--desk-text-muted)]">
                      {p.count} {p.count === 1 ? 'session' : 'sessions'} in the next 7 days
                    </span>
                    <Link
                      to={`/dashboard?practice=${p.profileId}`}
                      className="ml-auto font-bold text-[var(--desk-pine-600)] hover:underline"
                    >
                      Open {p.name}
                    </Link>
                  </div>
                ))}
              </Card>
            </section>
          ) : null}
        </div>
      )}
    </Page>
  );
}
