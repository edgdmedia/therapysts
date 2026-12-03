import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Page, PageHeader, ResponsiveTable, StatusBadge, type Column } from '@therapysts/ui';
import { api } from '../../utils/apiClient';
import { RouterLink } from '../../components/shell/RouterLink';
import { PaymentChip } from '../../components/booking/PaymentChip';
import { activeDisplayPrefs, formatWhen } from '../../utils/displayFormat';
import { sessionStatus } from '../../utils/sessionStatus';
import { useAuth } from '../../context/AuthContext';
import { cachedPractices, loadPractices } from '../../components/shell/practiceList';

export interface SessionRow {
  id: string;
  startsAt: string;
  endsAt: string;
  status: string;
  /** Left for the client to choose a new time (shown as Open). */
  unscheduledAt?: string | null;
  paymentMethod: string;
  amountKobo: string | null;
  holdExpiresAt: string | null;
  bookedBy: string | null;
  client: { id: string; name: string };
  serviceTitle: string;
  provider: { id: string; name: string };
  channel: string;
  /** All practices: the practice it belongs to, and my profile there. */
  practice?: { profileId: string; name: string };
}

const when = (iso: string) => formatWhen(iso, 'short');

const TABS = ['Upcoming', 'Past', 'All'] as const;
const SCOPES = [
  { key: 'here', label: 'This practice' },
  { key: 'all', label: 'All practices' },
] as const;

const segmented = 'h-[40px] p-1 bg-[var(--desk-surface-muted)] rounded-[14px] inline-flex gap-1 border border-[var(--desk-border)]';
const segment = (on: boolean) =>
  `px-4 shrink-0 whitespace-nowrap rounded-[10px] text-xs font-bold cursor-pointer ${on ? 'bg-white text-[var(--desk-text)] shadow-xs' : 'text-[var(--desk-text-muted)]'}`;

/**
 * The register. Someone in two or more practices can also see "All
 * practices": their own sessions everywhere, in the same table, each with its
 * practice (docs/plans/2026-12-03-all-practices-view.md, decision 3). Opening
 * one from another practice switches there first (decision 5).
 */
export function SessionsPage({ can }: { can: { viewAll: boolean } }) {
  const { profile } = useAuth();
  const [params, setParams] = useSearchParams();
  const [practiceCount, setPracticeCount] = useState(() => cachedPractices().length);
  useEffect(() => {
    loadPractices().then((list) => setPracticeCount(list.length)).catch(() => undefined);
  }, []);
  // Only someone with their own sessions has an "all": the front desk books for others.
  const canSeeAll = practiceCount > 1 && (profile?.permissions ?? []).includes('clinical.record');
  const all = params.get('scope') === 'all' && canSeeAll;
  const setScope = (key: 'here' | 'all') => {
    const next = new URLSearchParams(params);
    if (key === 'all') next.set('scope', 'all');
    else next.delete('scope');
    setParams(next, { replace: true });
  };
  const [tab, setTab] = useState<(typeof TABS)[number]>('Upcoming');
  const [rows, setRows] = useState<SessionRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState('');

  useEffect(() => {
    setLoading(true);
    const query = new URLSearchParams();
    if (tab !== 'All') query.set('status', tab.toLowerCase());
    if (q.trim()) query.set('q', q.trim());
    api
      .get<SessionRow[]>(`/v1/consult/${all ? 'me' : 'practice'}/sessions?${query.toString()}`)
      .then((r) => { setRows(r); setError(null); })
      .catch((err) => setError(err instanceof Error ? err.message : 'Could not load the sessions'))
      .finally(() => setLoading(false));
  }, [tab, q, all]);

  const columns: Column<SessionRow>[] = [
    {
      key: 'client',
      header: 'Client',
      sort: (a, b) => a.client.name.localeCompare(b.client.name),
      cell: (r) => (
        <span className="flex items-center gap-2 min-w-0">
          <span className="min-w-0">
            <span className="block text-[13px] font-bold text-[var(--desk-text)] truncate">{r.client.name}</span>
            <span className="block text-[11.5px] text-[var(--desk-text-subtle)] truncate">{r.serviceTitle}</span>
          </span>
        </span>
      ),
      className: 'w-full max-w-0',
    },
    { key: 'when', header: 'When', sort: (a, b) => a.startsAt.localeCompare(b.startsAt), cell: (r) => <span className="whitespace-nowrap">{when(r.startsAt)}</span> },
    ...(all ? [{ key: 'practice', header: 'Practice', priority: 'md' as const, cell: (r: SessionRow) => <span className="truncate">{r.practice?.name}</span> }] : []),
    ...(can.viewAll && !all ? [{ key: 'provider', header: 'Practitioner', priority: 'md' as const, cell: (r: SessionRow) => <span className="truncate">{r.provider.name}</span> }] : []),
    { key: 'status', header: 'Status', priority: 'md', cell: (r) => { const st = sessionStatus(r, new Date(), activeDisplayPrefs().timezone); return <StatusBadge status={st.label} tone={st.tone} />; } },
    { key: 'payment', header: 'Payment', priority: 'lg', cell: (r) => <PaymentChip status={r.status} paymentMethod={r.paymentMethod} holdExpiresAt={r.holdExpiresAt} /> },
  ];

  return (
    <Page
      header={
        <PageHeader
          eyebrow="THE REGISTER"
          title="Sessions"
          actions={
            <div className="flex flex-wrap items-center gap-2">
              {canSeeAll ? (
                <div role="group" aria-label="Which practices" className={segmented}>
                  {SCOPES.map((s) => (
                    <button key={s.key} type="button" aria-pressed={(s.key === 'all') === all} onClick={() => setScope(s.key)} className={segment((s.key === 'all') === all)}>
                      {s.label}
                    </button>
                  ))}
                </div>
              ) : null}
              <div role="tablist" className={segmented}>
                {TABS.map((t) => (
                  <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={segment(tab === t)}>
                    {t}
                  </button>
                ))}
              </div>
            </div>
          }
        />
      }
    >
      {error ? (
        <div role="alert" className="rounded-[14px] border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">{error}</div>
      ) : null}
      <div className="rounded-[20px] border border-[var(--desk-border)] bg-white overflow-hidden">
        <ResponsiveTable<SessionRow>
          caption="Sessions"
          rows={rows}
          rowKey={(r) => r.id}
          rowLabel={(r) => `${r.client.name}, ${when(r.startsAt)}${all && r.practice ? `, ${r.practice.name}` : ''}`}
          columns={columns}
          rowHref={(r) =>
            r.practice && r.practice.profileId !== String(profile?.id ?? '')
              ? `/dashboard/sessions/${r.id}?practice=${r.practice.profileId}`
              : `/dashboard/sessions/${r.id}`
          }
          LinkComponent={RouterLink}
          state={loading ? 'loading' : 'ready'}
          empty={tab === 'Upcoming' ? 'Nothing scheduled ahead.' : 'No sessions here yet.'}
          filter={{ placeholder: 'Search sessions', query: q, onQueryChange: setQ }}
        />
      </div>
    </Page>
  );
}
