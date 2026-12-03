import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { cachedPractices, loadPractices } from './practiceList';

/**
 * "This practice" or "All practices" (docs/plans/2026-12-03-all-practices-view.md,
 * decision 2), kept in the address as `?scope=all`. Offered only to someone
 * with their own clinical work in two or more practices; the front desk books
 * for others, so has no "all" of its own.
 */
export function usePracticeScope() {
  const { profile } = useAuth();
  const [params, setParams] = useSearchParams();
  const [practiceCount, setPracticeCount] = useState(() => cachedPractices().length);
  useEffect(() => {
    loadPractices().then((list) => setPracticeCount(list.length)).catch(() => undefined);
  }, []);
  const canSeeAll = practiceCount > 1 && (profile?.permissions ?? []).includes('clinical.record');
  const all = params.get('scope') === 'all' && canSeeAll;
  const setAll = (on: boolean) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (on) next.set('scope', 'all');
        else next.delete('scope');
        return next;
      },
      { replace: true },
    );
  return { canSeeAll, all, setAll };
}

export const segmented = 'h-[40px] p-1 bg-[var(--desk-surface-muted)] rounded-[14px] inline-flex gap-1 border border-[var(--desk-border)]';
export const segment = (on: boolean) =>
  `px-4 shrink-0 whitespace-nowrap rounded-[10px] text-xs font-bold cursor-pointer ${on ? 'bg-white text-[var(--desk-text)] shadow-xs' : 'text-[var(--desk-text-muted)]'}`;

export function ScopeToggle({ scope }: { scope: ReturnType<typeof usePracticeScope> }) {
  if (!scope.canSeeAll) return null;
  return (
    <div role="group" aria-label="Which practices" className={segmented}>
      {[false, true].map((on) => (
        <button key={String(on)} type="button" aria-pressed={on === scope.all} onClick={() => scope.setAll(on)} className={segment(on === scope.all)}>
          {on ? 'All practices' : 'This practice'}
        </button>
      ))}
    </div>
  );
}
