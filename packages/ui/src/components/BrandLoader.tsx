import React from 'react';

/**
 * The loader for the few waits a page can't fill with its own layout (a
 * session being restored, a full-page hand-off). The Therapysts mark draws
 * itself: the two paths of the y come in one after the other and meet, then
 * fade and start again. Reduced motion shows the mark still.
 *
 * Paths are the mark's own (brand/therapysts/logos/therapysts-mark.svg).
 */
export function BrandLoader({ size = 56, label = 'Loading', fullScreen = false }: { size?: number; label?: string; fullScreen?: boolean }) {
  const mark = (
    <span role="status" aria-live="polite" className="inline-flex flex-col items-center gap-3">
      <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true" className="ds-brand-loader">
        <g fill="none" stroke="var(--desk-pine-600, #2A56A8)" strokeWidth="11" strokeLinecap="round" strokeLinejoin="round">
          <path className="ds-brand-loader-a" pathLength={1} d="M26 18 C28 42 42 58 64 61" />
          <path className="ds-brand-loader-b" pathLength={1} d="M74 18 C74 52 62 76 38 88" />
        </g>
      </svg>
      <span className="sr-only">{label}</span>
    </span>
  );
  if (!fullScreen) return mark;
  return <div className="min-h-screen w-full flex items-center justify-center bg-[var(--desk-surface)]">{mark}</div>;
}
