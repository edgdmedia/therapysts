import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Card } from '../components/Card';
import { Button } from '../components/Button';

/**
 * A live preview of a page at a device's real width, scaled down to fit the
 * space it has, with a full-screen view (like a page builder's responsive
 * preview). The content always lays out at the device width, so Phone shows
 * the phone layout rather than a shrunken desktop.
 */
export interface ScaledPreviewProps {
  /** The page/content to preview. Rendered at the chosen device's width, then scaled to fit. */
  children: ReactNode;
  /** The desktop width the content assumes (px). Default 1180. */
  width?: number;
  /** Height of the preview area (px). Default 580. */
  minHeight?: number;
  /** Whether to show the device width selector. Default true. */
  showDeviceSwitch?: boolean;
  /** Whether to offer opening the real page. Default true (needs onFullScreen). */
  showFullScreen?: boolean;
  /** Label for the open-the-real-page button. Default "View full screen". */
  fullScreenLabel?: string;
  /** Opens the real page, in a new tab. */
  onFullScreen?: () => void;
  /** The device shown first. Default desktop. */
  initialDevice?: 'phone' | 'tablet' | 'desktop';
  /** Additional className for the outer card. */
  className?: string;
}

type Device = 'phone' | 'tablet' | 'desktop';

/** Device sizes in CSS pixels: width, and the screen height shown. */
export function deviceSize(device: Device, desktopWidth: number): { width: number; height: number } {
  if (device === 'phone') return { width: 390, height: 780 };
  if (device === 'tablet') return { width: 768, height: 1000 };
  return { width: desktopWidth, height: Math.round(desktopWidth * 0.62) };
}

/** How much to shrink a `width`×`height` screen to fit `space` (never enlarges). */
export function fitScale(width: number, height: number, space: { width: number; height: number }): number {
  if (space.width <= 0) return 1;
  return Math.min(1, space.width / width, space.height > 0 ? space.height / height : 1);
}

/** The element's content size; a callback ref, so it also follows elements that mount later (the dialog). */
function useSize<T extends HTMLElement>() {
  const [size, setSize] = useState({ width: 0, height: 0 });
  const observer = useRef<ResizeObserver | null>(null);
  const ref = useCallback((el: T | null) => {
    observer.current?.disconnect();
    observer.current = null;
    if (!el || typeof ResizeObserver === 'undefined') return;
    observer.current = new ResizeObserver(([entry]) => setSize({ width: entry.contentRect.width, height: entry.contentRect.height }));
    observer.current.observe(el);
  }, []);
  return [ref, size] as const;
}

const DEVICES: { key: Device; label: string }[] = [
  { key: 'phone', label: 'Phone' },
  { key: 'tablet', label: 'Tablet' },
  { key: 'desktop', label: 'Desktop' },
];

function DeviceSwitch({ device, onChange }: { device: Device; onChange: (d: Device) => void }) {
  return (
    <div className="flex items-center gap-1 bg-[var(--desk-surface-muted)] p-1 rounded-[12px]" role="group" aria-label="Preview width">
      {DEVICES.map((d) => (
        <button
          key={d.key}
          type="button"
          onClick={() => onChange(d.key)}
          className={`px-3 py-1 text-xs font-bold rounded-[8px] transition-all ${
            device === d.key ? 'bg-white text-[var(--desk-text)] shadow-xs' : 'text-[var(--desk-text-muted)]'
          }`}
          aria-pressed={device === d.key}
        >
          {d.label}
        </button>
      ))}
    </div>
  );
}

/** One device screen, scaled to fit its box and centred in it. */
function Screen({ device, desktopWidth, space, interactive, children }: {
  device: Device;
  desktopWidth: number;
  space: { width: number; height: number };
  interactive: boolean;
  children: ReactNode;
}) {
  const { width, height } = deviceSize(device, desktopWidth);
  const scale = fitScale(width, height, space);
  return (
    <div
      className="relative mx-auto overflow-hidden rounded-[14px] border border-[var(--desk-border)] bg-white shadow-sm"
      style={{ width: width * scale, height: height * scale }}
    >
      <div
        className={`absolute left-0 top-0 origin-top-left ${interactive ? 'overflow-y-auto' : 'pointer-events-none select-none overflow-hidden'}`}
        aria-hidden={interactive ? undefined : true}
        style={{ width, height, transform: `scale(${scale})` }}
      >
        {children}
      </div>
    </div>
  );
}

export function ScaledPreview({
  children,
  width: desktopWidth = 1180,
  minHeight = 580,
  showDeviceSwitch = true,
  showFullScreen = true,
  fullScreenLabel = 'View full screen',
  onFullScreen,
  initialDevice = 'desktop',
  className = '',
}: ScaledPreviewProps) {
  const [device, setDevice] = useState<Device>(initialDevice);
  const [expanded, setExpanded] = useState(false);
  const [boxRef, box] = useSize<HTMLDivElement>();
  const [stageRef, stage] = useSize<HTMLDivElement>();
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!expanded) return;
    // Focus goes into the dialog and back to whatever opened it.
    const opener = document.activeElement as HTMLElement | null;
    dialogRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setExpanded(false);
    };
    document.addEventListener('keydown', onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
      opener?.focus?.();
    };
  }, [expanded]);

  return (
    <Card padding="p-[22px]" className={`space-y-4 ${className}`}>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--desk-border)] pb-3">
        <span className="text-[9px] font-black tracking-[0.2em] uppercase text-[var(--desk-text-subtle)]">LIVE SCALED PREVIEW</span>
        {showDeviceSwitch && <DeviceSwitch device={device} onChange={setDevice} />}
      </div>

      <div
        ref={boxRef}
        className="rounded-[20px] border border-[var(--desk-border)] bg-[var(--desk-surface)] p-4 flex items-center justify-center overflow-hidden"
        style={{ height: minHeight }}
      >
        <Screen device={device} desktopWidth={desktopWidth} space={{ width: box.width - 32, height: box.height - 32 }} interactive={false}>
          {children}
        </Screen>
      </div>

      <div className="flex flex-col gap-2 pt-1 sm:flex-row">
        <Button variant="secondary" size="sm" onClick={() => setExpanded(true)} className="w-full">
          Expand preview
        </Button>
        {showFullScreen && onFullScreen && (
          <Button variant="ghost" size="sm" onClick={onFullScreen} className="w-full">
            {fullScreenLabel}
          </Button>
        )}
      </div>

      {expanded && (
        <div ref={dialogRef} tabIndex={-1} role="dialog" aria-modal="true" aria-label="Preview" className="outline-none fixed inset-0 z-[100] flex flex-col bg-[var(--desk-sidebar)]/95">
          <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
            <span className="text-[13px] font-bold text-white">Preview</span>
            <div className="flex items-center gap-3">
              <DeviceSwitch device={device} onChange={setDevice} />
              {onFullScreen && (
                <Button variant="secondary" size="sm" onClick={onFullScreen}>
                  Open in new tab
                </Button>
              )}
              <Button variant="secondary" size="sm" onClick={() => setExpanded(false)}>
                Close
              </Button>
            </div>
          </div>
          <div ref={stageRef} className="flex-1 min-h-0 flex items-center justify-center p-4 sm:p-8">
            <Screen device={device} desktopWidth={desktopWidth} space={{ width: stage.width - 32, height: stage.height - 32 }} interactive>
              {children}
            </Screen>
          </div>
        </div>
      )}
    </Card>
  );
}
