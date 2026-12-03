import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Card, SkeletonRows } from '@therapysts/ui';
import { api } from '../../../utils/apiClient';

type Practice = {
  profileId: string;
  name: string;
  offersOnline: boolean;
  offersInPerson: boolean;
  locations: { id: string; name: string }[];
};

/**
 * My profile, All practices (docs/plans/2026-12-03-all-practices-view.md):
 * "This practice" has no single practice here, so each practice I work at is
 * listed with how I see clients there, and a link that switches to it and
 * opens its settings.
 */
export function AtEachPractice() {
  const [practices, setPractices] = useState<Practice[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    api
      .get<{ practices: Practice[] }>('/v1/consult/me/hours')
      .then((d) => setPractices(d.practices))
      .catch(() => setFailed(true));
  }, []);

  if (failed) return <p className="m-0 text-[13px] text-[var(--desk-danger)]">We couldn't load your practices. Please refresh.</p>;
  if (!practices) return <SkeletonRows rows={3} />;
  return (
    <Card padding="p-5" className="space-y-1">
      <p className="m-0 mb-2 text-[13px] text-[var(--desk-text-muted)]">
        How clients reach you, video, locations and your welcome are set at each practice.
      </p>
      {practices.map((p) => {
        const ways = [p.offersOnline ? 'Online' : null, p.offersInPerson ? `In person${p.locations.length ? ` (${p.locations.map((l) => l.name).join(', ')})` : ''}` : null].filter(Boolean);
        return (
          <div key={p.profileId} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2.5 border-t border-[var(--desk-border-soft)] first:border-t-0 text-[13px]">
            <span className="font-bold text-[var(--desk-text)] min-w-[160px]">{p.name}</span>
            <span className="text-[var(--desk-text-muted)]">{ways.length ? ways.join(' · ') : 'Not seeing clients yet'}</span>
            <Link to={`/dashboard/profile?tab=practice&practice=${p.profileId}`} className="ml-auto font-bold text-[var(--desk-pine-600)] hover:underline">
              Edit at {p.name}
            </Link>
          </div>
        );
      })}
    </Card>
  );
}
