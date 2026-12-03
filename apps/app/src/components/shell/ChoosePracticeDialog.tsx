import { useEffect, useState } from 'react';
import { Button, Card, Eyebrow } from '@therapysts/ui';
import { cachedPractices, loadPractices, type MyPractice } from './practiceList';

/**
 * All practices, phase 4: something new (a booking) belongs to one practice,
 * so it starts by asking which. Choosing opens `then` at that practice, which
 * leaves All practices (see PracticeShell, `?practice=`).
 */
export function ChoosePracticeDialog({ what, then, onClose }: { what: string; then: string; onClose: () => void }) {
  const [practices, setPractices] = useState<MyPractice[]>(() => cachedPractices());
  useEffect(() => {
    loadPractices().then(setPractices).catch(() => undefined);
  }, []);
  const open = (p: MyPractice) => {
    const [path, query] = then.split('?');
    const q = new URLSearchParams(query ?? '');
    q.set('practice', p.profileId);
    window.location.assign(`${path}?${q}`);
  };
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4" role="dialog" aria-modal="true" aria-label={`${what}: which practice?`}>
      <Card padding="p-5" className="w-full max-w-[420px] space-y-3">
        <Eyebrow>{what.toUpperCase()}</Eyebrow>
        <p className="m-0 text-[14px] font-bold text-[var(--desk-text)]">At which practice?</p>
        <div className="flex flex-col gap-2">
          {practices.map((p) => (
            <button
              key={p.profileId}
              type="button"
              onClick={() => open(p)}
              className="w-full rounded-[12px] border border-[var(--desk-border)] px-3 py-2.5 text-left text-[14px] font-bold text-[var(--desk-text)] hover:bg-[var(--desk-surface-alt)] cursor-pointer"
            >
              {p.name}
            </button>
          ))}
        </div>
        <Button variant="ghost" onClick={onClose}>
          Close
        </Button>
      </Card>
    </div>
  );
}
