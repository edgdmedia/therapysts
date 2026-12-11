import { createPortal } from 'react-dom';
import { useEffect, useRef, useState } from 'react';
import { Download, Monitor, Share, SquarePlus, X } from 'lucide-react';
import { Button, useFocusTrap } from '@therapysts/ui';
import { promptInstall, useInstallState } from '../../lib/install';
import { DESKTOP_DOWNLOAD_URL, isComputer } from '../../lib/desktop';

/**
 * Explains and performs installing the app on this device. `appName` is what
 * appears on the home screen: "Therapysts Desk" for staff, the practice's
 * name on its portal. `offerDesktop`: also offer the desktop app (staff only;
 * it opens the Desk, not a practice's portal).
 */
export function InstallAppDialog({
  appName,
  onClose,
  offerDesktop = false,
}: {
  appName: string;
  onClose: () => void;
  offerDesktop?: boolean;
}) {
  const state = useInstallState();
  const ref = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);
  useFocusTrap(ref, true);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  async function install() {
    setBusy(true);
    try {
      if (await promptInstall()) onClose();
    } finally {
      setBusy(false);
    }
  }

  // Portal: the header's backdrop-blur would otherwise pin this "fixed" overlay inside the header.
  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-[var(--desk-sidebar)]/60 p-4"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby="install-app-title"
        className="w-full max-w-[400px] rounded-[20px] bg-[var(--desk-card)] p-6 shadow-2xl space-y-4"
      >
        <div className="flex items-start justify-between gap-3">
          <h2 id="install-app-title" className="text-[17px] font-bold text-[var(--desk-text)]">
            Install {appName}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="h-8 w-8 -mt-1 -mr-1 inline-flex items-center justify-center rounded-[8px] text-[var(--desk-text-muted)] hover:bg-[var(--desk-surface-muted)] cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {state === 'installed' ? (
          <p className="text-[14px] text-[var(--desk-text-body)]">
            {appName} is installed on this device. Open it from your home screen, dock or start menu.
          </p>
        ) : (
          <p className="text-[14px] text-[var(--desk-text-body)]">
            Open {appName} from your home screen like any other app: it starts faster, has its own window, and
            stays signed in on this device.
          </p>
        )}

        {state === 'prompt' ? (
          <Button fullWidth icon={<Download className="h-4 w-4" aria-hidden="true" />} disabled={busy} onClick={install}>
            Install
          </Button>
        ) : null}

        {state === 'ios' ? (
          <ol className="space-y-3 text-[14px] text-[var(--desk-text)]">
            <li className="flex items-center gap-3">
              <Step n={1} />
              <span>
                Tap <Share className="inline h-4 w-4 -mt-1" aria-label="Share" /> <strong>Share</strong> in the
                browser bar.
              </span>
            </li>
            <li className="flex items-center gap-3">
              <Step n={2} />
              <span>
                Scroll down and tap <SquarePlus className="inline h-4 w-4 -mt-1" aria-hidden="true" />{' '}
                <strong>Add to Home Screen</strong>.
              </span>
            </li>
            <li className="flex items-center gap-3">
              <Step n={3} />
              <span>
                Tap <strong>Add</strong>.
              </span>
            </li>
          </ol>
        ) : null}

        {state === 'manual' ? (
          <div className="space-y-2 text-[14px] text-[var(--desk-text-body)]">
            <p>
              In <strong>Chrome</strong> or <strong>Edge</strong>, use the install icon at the right of the address
              bar, or the browser menu: <strong>Install {appName}</strong> (Edge: Apps, then Install this site as an
              app).
            </p>
            <p>
              On an <strong>iPhone or iPad</strong>, open this page in Safari and use Share, then Add to Home Screen.
            </p>
            <p>Firefox on a computer cannot install apps; open this page in Chrome or Edge instead.</p>
          </div>
        ) : null}

        {offerDesktop && state !== 'installed' && isComputer() ? (
          <p className="flex items-start gap-2 pt-3 border-t border-[var(--desk-border-soft)] text-[13px] text-[var(--desk-text-body)]">
            <Monitor className="h-4 w-4 mt-0.5 shrink-0 text-[var(--desk-text-muted)]" aria-hidden="true" />
            <span>
              Prefer a full desktop app? It shows notifications even with the window closed.{' '}
              <a
                href={DESKTOP_DOWNLOAD_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="font-bold text-[var(--brand-primary)] underline underline-offset-2"
              >
                Download for Mac, Windows or Linux
              </a>
            </span>
          </p>
        ) : null}

        <Button variant="secondary" fullWidth onClick={onClose}>
          {state === 'installed' ? 'Done' : 'Not now'}
        </Button>
      </div>
    </div>,
    document.body,
  );
}

function Step({ n }: { n: number }) {
  return (
    <span
      aria-hidden="true"
      className="h-6 w-6 shrink-0 rounded-full bg-[var(--brand-fill)] text-[var(--brand-primary)] text-[12px] font-bold inline-flex items-center justify-center"
    >
      {n}
    </span>
  );
}
