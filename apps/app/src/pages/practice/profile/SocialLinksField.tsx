import { createElement, useId, useRef } from 'react';
import { Plus, X } from 'lucide-react';
import { Button, SOCIAL_ICONS } from '@therapysts/ui';
import { MAX_SOCIAL_LINKS } from './profileApi';
import { QUICK_LINKS, linkSite } from './socialPlatform';

/** A platform's icon, from the same shapes the public profile shows. */
export function SocialIcon({ platform, size = 18 }: { platform: string; size?: number }) {
  const nodes = SOCIAL_ICONS[platform] ?? SOCIAL_ICONS.website;
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden focusable="false">
      {nodes.map(([tag, attrs], i) => createElement(tag, { key: i, ...attrs }))}
    </svg>
  );
}

/**
 * Links shown on the profile (§6.1): any https link, up to MAX_SOCIAL_LINKS.
 * Quick-add buttons start a link for the popular sites; each link shows its
 * site's icon as you type, and anything else shows as your website.
 */
export function SocialLinksField({ value, onChange }: { value: string[]; onChange: (links: string[]) => void }) {
  const id = useId();
  const rows = value.length ? value : [''];
  const inputs = useRef<(HTMLInputElement | null)[]>([]);
  const setRow = (i: number, v: string) => onChange(rows.map((r, j) => (j === i ? v : r)));
  const removeRow = (i: number) => onChange(rows.filter((_, j) => j !== i));
  const full = rows.filter((r) => r.trim()).length >= MAX_SOCIAL_LINKS;

  /** Fill the first empty row (or add one) with the site's start, and put the cursor at its end. */
  const quickAdd = (start: string) => {
    const empty = rows.findIndex((r) => !r.trim());
    const at = empty === -1 ? rows.length : empty;
    onChange(empty === -1 ? [...rows, start] : rows.map((r, j) => (j === at ? start : r)));
    requestAnimationFrame(() => {
      const input = inputs.current[at];
      input?.focus();
      input?.setSelectionRange(start.length, start.length);
    });
  };

  return (
    <fieldset className="flex flex-col gap-3 min-w-0">
      <legend className="text-[14px] font-bold text-[var(--desk-text)] mb-1">Links</legend>
      <p className="text-[13px] text-[var(--desk-text-muted)] -mt-1">Add the places clients can find you. Up to {MAX_SOCIAL_LINKS}.</p>
      {!full && (
        <div className="flex flex-wrap gap-2" aria-label="Add a link for">
          {QUICK_LINKS.map((q) => (
            <button
              key={q.platform}
              type="button"
              onClick={() => quickAdd(q.start)}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[var(--desk-border)] bg-white px-3 text-[12.5px] font-semibold text-[var(--desk-text-body)] hover:bg-[var(--desk-surface)]"
            >
              <SocialIcon platform={q.platform} size={15} />
              {q.label}
            </button>
          ))}
        </div>
      )}
      {rows.map((row, i) => {
        const site = row.trim() ? linkSite(row) : null;
        const inputId = `${id}-${i}`;
        return (
          <div key={i} className="flex items-start gap-2">
            <span
              className="mt-0 h-11 w-11 shrink-0 inline-flex items-center justify-center rounded-[12px] bg-[var(--desk-surface)] text-[var(--desk-pine-600)]"
              title={site?.label}
            >
              <SocialIcon platform={site?.platform ?? 'website'} />
            </span>
            <div className="flex-1 min-w-0">
              <label htmlFor={inputId} className="sr-only">Link {i + 1}</label>
              <input
                id={inputId}
                ref={(el) => {
                  inputs.current[i] = el;
                }}
                type="url"
                inputMode="url"
                placeholder="https://"
                value={row}
                onChange={(e) => setRow(i, e.target.value)}
                aria-describedby={`${inputId}-hint`}
                className="w-full h-11 rounded-[12px] border border-[var(--desk-border,#E2E8F0)] bg-white px-3 text-[14px] text-[var(--desk-text)] focus:outline-none focus:ring-2 focus:ring-[var(--desk-pine-600)]/30"
              />
              <p id={`${inputId}-hint`} className={`mt-1 text-[12px] ${row.trim() && !site ? 'text-[var(--desk-danger)]' : 'text-[var(--desk-text-muted)]'}`}>
                {!row.trim() ? ' ' : site?.label ?? 'Use a full link starting with https://'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => removeRow(i)}
              aria-label={`Remove link ${i + 1}`}
              className="h-11 w-11 shrink-0 inline-flex items-center justify-center rounded-[12px] border border-[var(--desk-border)] text-[var(--desk-text-body)] hover:bg-[var(--desk-surface)]"
            >
              <X size={16} aria-hidden />
            </button>
          </div>
        );
      })}
      {rows.length < MAX_SOCIAL_LINKS && (
        <div>
          <Button variant="ghost" onClick={() => onChange([...rows, ''])}>
            <Plus size={16} aria-hidden /> Add another link
          </Button>
        </div>
      )}
    </fieldset>
  );
}
