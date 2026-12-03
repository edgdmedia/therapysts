import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useToast } from '@therapysts/ui';
import { useAuth } from '../../context/AuthContext';
import { cachedPractices, loadPractices, type MyPractice } from './practiceList';
import { samePageAt } from './practiceNav';
import { isAllPracticesPage, useAllPractices } from './PracticeScope';

const ROLE_LABEL: Record<string, string> = { OWNER: 'Owner', ADMIN: 'Admin', THERAPIST: 'Therapist', RECEPTIONIST: 'Receptionist' };
const roleLabel = (role: string | undefined) => (role ? ROLE_LABEL[role] ?? role.charAt(0) + role.slice(1).toLowerCase() : '');

/**
 * The left of the site header: which practice you're in, and, for someone
 * who belongs to more than one, a menu to move to another. Moving starts a
 * new session for that practice and reloads, so nothing from the last
 * practice stays on screen.
 */
export function PracticeSwitcher() {
  const { profile, switchPractice } = useAuth();
  const toast = useToast();
  const [practices, setPractices] = useState<MyPractice[]>(() => cachedPractices());
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const all = useAllPractices();
  const navigate = useNavigate();
  const trigger = useRef<HTMLButtonElement>(null);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    loadPractices().then(setPractices).catch(() => undefined);
  }, [profile?.id]);

  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', away);
    return () => document.removeEventListener('mousedown', away);
  }, [open]);

  const name = all.on ? 'All practices' : profile?.practiceName ?? practices.find((p) => p.current)?.name ?? 'Your practice';
  const role = all.on ? 'Your work at every practice' : roleLabel(profile?.role);
  const several = practices.length > 1;

  const label = (
    <span className="min-w-0 flex flex-col items-start leading-tight">
      <span className="max-w-[46vw] md:max-w-[340px] truncate text-[14.5px] font-bold text-[var(--desk-text)]">{name}</span>
      {role ? <span className="text-[11.5px] font-semibold text-[var(--desk-text-muted)]">{role}</span> : null}
    </span>
  );

  if (!several) return <div className="min-w-0 flex items-center">{label}</div>;

  const here = () => window.location.pathname + window.location.search;

  // Phase 4: All practices is a place like any practice; the same page when it has one.
  const goAll = () => {
    setOpen(false);
    if (all.on) return;
    all.setOn(true);
    navigate(isAllPracticesPage(window.location.pathname) ? here() : '/dashboard');
  };

  const go = async (p: MyPractice) => {
    if (busy) return;
    if (p.current) {
      setOpen(false);
      if (all.on) all.setOn(false);
      return;
    }
    all.setOn(false);
    setBusy(p.profileId);
    try {
      const next = await switchPractice(p.profileId);
      // Decision 1 (docs/plans/2026-12-03-all-practices-view.md): the same page there.
      window.location.assign(samePageAt(window.location.pathname, window.location.search, next));
    } catch {
      setBusy(null);
      toast.error(`We couldn't open ${p.name}. Please try again.`);
    }
  };

  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      setOpen(false);
      trigger.current?.focus();
    }
  };

  return (
    <div ref={box} className="relative min-w-0" onKeyDown={onKey}>
      <button
        ref={trigger}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Practice: ${name}. Switch practice`}
        onClick={() => setOpen((v) => !v)}
        className="min-w-0 flex items-center gap-2 rounded-[12px] px-2.5 py-1.5 -ml-2.5 hover:bg-[var(--desk-surface-alt)] cursor-pointer"
      >
        {label}
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true" className="shrink-0 text-[var(--desk-text-muted)]">
          <path d="m7 10 5 5 5-5" />
        </svg>
      </button>
      {open ? (
        <div role="menu" aria-label="Your practices" className="absolute left-0 top-[calc(100%+8px)] z-40 w-[300px] max-w-[90vw] rounded-[18px] border border-[var(--desk-border)] bg-[var(--desk-card)] shadow-[var(--desk-shadow-lg)] p-2">
          <p className="m-0 px-3 pt-1.5 pb-2 text-[11px] font-bold tracking-[0.1em] text-[var(--desk-text-muted)]">YOUR PRACTICES</p>
          {all.available ? (
            <button
              type="button"
              role="menuitemradio"
              aria-checked={all.on}
              disabled={Boolean(busy)}
              onClick={goAll}
              className={`w-full flex items-center gap-3 rounded-[12px] px-3 py-2.5 text-left cursor-pointer ${all.on ? 'bg-[var(--desk-surface-alt)]' : 'hover:bg-[var(--desk-surface-alt)]'}`}
            >
              <span aria-hidden="true" className="h-8 w-8 rounded-[8px] bg-[var(--desk-pine-600)] text-white text-[12px] font-extrabold flex items-center justify-center shrink-0">All</span>
              <span className="min-w-0 flex-1 flex flex-col">
                <span className="truncate text-[14px] font-bold text-[var(--desk-text)]">All practices</span>
                <span className="text-[12px] text-[var(--desk-text-muted)]">Your sessions, hours and notices together</span>
              </span>
              {all.on ? (
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" aria-hidden="true" className="text-[var(--desk-pine-600)] shrink-0">
                  <path d="m5 12 5 5L20 7" />
                </svg>
              ) : null}
            </button>
          ) : null}
          {practices.map((p) => {
            const chosen = p.current && !all.on;
            return (
            <button
              key={p.profileId}
              type="button"
              role="menuitemradio"
              aria-checked={chosen}
              disabled={Boolean(busy)}
              onClick={() => void go(p)}
              className={`w-full flex items-center gap-3 rounded-[12px] px-3 py-2.5 text-left cursor-pointer disabled:cursor-wait ${chosen ? 'bg-[var(--desk-surface-alt)]' : 'hover:bg-[var(--desk-surface-alt)]'}`}
            >
              {p.logoUrl ? (
                <img src={p.logoUrl} alt="" className="h-8 w-8 rounded-[8px] object-contain bg-white border border-[var(--desk-border)] shrink-0" />
              ) : (
                <span aria-hidden="true" className="h-8 w-8 rounded-[8px] bg-[var(--desk-pine-100)] text-[var(--desk-pine-600)] text-[12px] font-extrabold flex items-center justify-center shrink-0">
                  {p.name.split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join('')}
                </span>
              )}
              <span className="min-w-0 flex-1 flex flex-col">
                <span className="truncate text-[14px] font-bold text-[var(--desk-text)]">{p.name}</span>
                <span className="text-[12px] text-[var(--desk-text-muted)]">{busy === p.profileId ? 'Opening…' : roleLabel(p.role)}</span>
              </span>
              {chosen ? (
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" aria-hidden="true" className="text-[var(--desk-pine-600)] shrink-0">
                  <path d="m5 12 5 5L20 7" />
                </svg>
              ) : null}
            </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
