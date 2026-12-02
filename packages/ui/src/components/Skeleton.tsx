import React from 'react';

/**
 * Placeholders shown where data is on its way, so a page draws its layout at
 * once and fills in. A soft shimmer on the design system's tint; still for
 * anyone who asks for reduced motion. Hidden from screen readers: the page
 * says "Loading" once (PageSkeleton, or the caller's own live region).
 */
export function Skeleton({
  width = '100%',
  height = 14,
  radius = 8,
  circle = false,
  className = '',
  style,
}: {
  width?: number | string;
  height?: number | string;
  radius?: number | string;
  circle?: boolean;
  className?: string;
  style?: React.CSSProperties;
}) {
  return (
    <span
      aria-hidden="true"
      data-skeleton=""
      className={`ds-skeleton block ${className}`}
      style={{ width: circle ? height : width, height, borderRadius: circle ? '999px' : radius, ...style }}
    />
  );
}

/** With a label, the placeholder announces itself once ("Loading…") to screen readers. */
function Announced({ label, children }: { label?: string; children: React.ReactNode }) {
  if (!label) return <>{children}</>;
  return (
    <span role="status" className="block">
      <span className="sr-only">{label}</span>
      {children}
    </span>
  );
}

/** Lines of text, the last one shorter, as paragraphs look. */
export function SkeletonText({ lines = 3, lineHeight = 12, gap = 8, label }: { lines?: number; lineHeight?: number; gap?: number; label?: string }) {
  return (
    <Announced label={label}>
      <span aria-hidden="true" className="flex flex-col" style={{ gap }}>
        {Array.from({ length: lines }, (_, i) => (
          <Skeleton key={i} height={lineHeight} width={i === lines - 1 && lines > 1 ? '62%' : '100%'} />
        ))}
      </span>
    </Announced>
  );
}

/** Rows of a table or list: an avatar-ish dot, a line and a short line. */
export function SkeletonRows({ rows = 5, avatar = true, label }: { rows?: number; avatar?: boolean; label?: string }) {
  return (
    <Announced label={label}>
    <span aria-hidden="true" className="flex flex-col">
      {Array.from({ length: rows }, (_, i) => (
        <span key={i} className="flex items-center gap-3 py-3 border-b border-[var(--desk-border)] last:border-b-0">
          {avatar ? <Skeleton circle height={32} /> : null}
          <span className="flex-1 flex flex-col gap-2">
            <Skeleton height={12} width={`${58 - (i % 3) * 9}%`} />
            <Skeleton height={10} width={`${34 + (i % 2) * 10}%`} />
          </span>
          <Skeleton height={12} width={64} />
        </span>
      ))}
    </span>
    </Announced>
  );
}

/**
 * A whole page on its way: heading, a row of tiles and a list. Used while a
 * page's code loads, so the shell never shows an empty area.
 */
export function PageSkeleton({ tiles = 4, rows = 6, label = 'Loading' }: { tiles?: number; rows?: number; label?: string }) {
  return (
    <div role="status" aria-live="polite" className="w-full max-w-[1280px] mx-auto px-4 py-5 md:px-[26px] md:py-7 flex flex-col gap-6">
      <span className="sr-only">{label}</span>
      <span aria-hidden="true" className="flex flex-col gap-2.5">
        <Skeleton height={10} width={90} />
        <Skeleton height={26} width={280} radius={10} />
      </span>
      {tiles > 0 ? (
        <span aria-hidden="true" className="grid gap-3" style={{ gridTemplateColumns: `repeat(auto-fit, minmax(160px, 1fr))` }}>
          {Array.from({ length: tiles }, (_, i) => (
            <span key={i} className="rounded-[20px] border border-[var(--desk-border)] bg-white p-4 flex flex-col gap-3">
              <Skeleton height={10} width="45%" />
              <Skeleton height={24} width="60%" radius={8} />
            </span>
          ))}
        </span>
      ) : null}
      <span aria-hidden="true" className="rounded-[24px] border border-[var(--desk-border)] bg-white px-5 py-2">
        <SkeletonRows rows={rows} />
      </span>
    </div>
  );
}
