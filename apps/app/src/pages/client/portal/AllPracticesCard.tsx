import { useEffect, useState } from 'react';
import { Card, useToast } from '@therapysts/ui';
import { setManyPractices } from '../../../utils/lastPractice';
import { DateTile } from './DateTile';
import { formatTimeRange } from './portalFormat';
import { loadClientPractices, openClientPractice, type ClientPractice } from './allPractices';

/**
 * A client seen by more than one practice: every upcoming session in one
 * list, and one tap into each practice's own portal. Shown only then.
 */
export function AllPracticesCard() {
  const toast = useToast();
  const [practices, setPractices] = useState<ClientPractice[]>([]);
  const [opening, setOpening] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    loadClientPractices()
      .then((list) => {
        if (!live) return;
        setPractices(list);
        setManyPractices(list.length > 1);
      })
      .catch(() => {
        /* The practice's own portal still works without this card. */
      });
    return () => {
      live = false;
    };
  }, []);

  if (practices.length < 2) return null;

  const sessions = practices
    .flatMap((p) => p.upcoming.map((s) => ({ ...s, practice: p })))
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt))
    .slice(0, 6);

  const open = async (p: ClientPractice) => {
    setOpening(p.profileId);
    try {
      await openClientPractice(p);
    } catch {
      setOpening(null);
      toast.error(`Couldn't open ${p.name}. Try again.`);
    }
  };

  return (
    <Card padding="p-5" className="space-y-3">
      <span className="text-[9px] font-black tracking-[0.22em] uppercase text-[var(--desk-text-subtle)] block">ALL YOUR SESSIONS</span>
      {sessions.length ? (
        <ul className="m-0 p-0 list-none">
          {sessions.map((s) => (
            <li key={`${s.practice.profileId}-${s.id}`} className="flex items-center gap-3 py-2 border-t border-[var(--desk-border-soft)] first:border-t-0">
              <DateTile startsAt={s.startsAt} />
              <span className="min-w-0">
                <span className="block text-[13.5px] font-bold text-[var(--desk-text)] truncate">{s.serviceTitle}</span>
                <span className="block text-[12px] text-[var(--desk-text-muted)] truncate">
                  {s.practice.name} · {formatTimeRange(s.startsAt, s.endsAt)}
                </span>
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="m-0 text-[13px] text-[var(--desk-text-muted)]">No sessions booked at any of your practices.</p>
      )}
      <div className="flex flex-col gap-2 border-t border-[var(--desk-border-soft)] pt-3">
        {practices
          .filter((p) => !p.current)
          .map((p) => (
            <button
              key={p.profileId}
              type="button"
              disabled={opening !== null}
              onClick={() => open(p)}
              className="text-left text-[13px] font-semibold text-[var(--desk-pine-600)] hover:underline disabled:opacity-60 cursor-pointer"
            >
              {opening === p.profileId ? `Opening ${p.name}…` : `Open your portal at ${p.name}`}
            </button>
          ))}
      </div>
    </Card>
  );
}
