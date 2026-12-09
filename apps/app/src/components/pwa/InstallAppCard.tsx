import { useState } from 'react';
import { Download, X } from 'lucide-react';
import { Button, Card } from '@therapysts/ui';
import { useInstallState } from '../../lib/install';
import { getAppType } from '../../utils/apiClient';
import { InstallAppDialog } from './InstallAppDialog';

// Installing is per device, so "not now" is remembered per device, not on the account.
const DISMISSED_KEY = 'therapysts_install_card_dismissed';

function wasDismissed(): boolean {
  try {
    return window.localStorage.getItem(DISMISSED_KEY) === '1';
  } catch {
    return false;
  }
}

/**
 * The client portal's offer to put the practice on the home screen. Shown on
 * the practice's own address only (there the app installs as the practice),
 * until installed or dismissed on this device. Install app stays in the
 * account menu either way.
 */
export function InstallAppCard({ appName }: { appName: string }) {
  const state = useInstallState();
  const [dismissed, setDismissed] = useState(wasDismissed);
  const [open, setOpen] = useState(false);
  if (state === 'installed' || dismissed || getAppType() !== 'booking') return null;

  function dismiss() {
    try {
      window.localStorage.setItem(DISMISSED_KEY, '1');
    } catch {
      // private mode: it simply shows again next visit
    }
    setDismissed(true);
  }

  return (
    <Card padding="p-5">
      <section aria-labelledby="install-card-title" className="space-y-3">
        <div className="flex items-start gap-3">
          <span className="h-10 w-10 rounded-full flex items-center justify-center shrink-0 bg-[var(--brand-fill)] text-[var(--brand-primary)]">
            <Download className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 id="install-card-title" className="text-[13.5px] font-bold text-[var(--desk-text)]">
              Add {appName} to your home screen
            </h2>
            <p className="text-[12px] text-[var(--desk-text-muted)]">Your sessions, forms and payments, one tap away.</p>
          </div>
          <button
            type="button"
            onClick={dismiss}
            aria-label="Not now"
            className="h-7 w-7 -mt-1 -mr-1 inline-flex items-center justify-center rounded-[8px] text-[var(--desk-text-muted)] hover:bg-[var(--desk-surface-muted)] cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        <Button variant="tenantSoft" size="sm" fullWidth onClick={() => setOpen(true)}>
          Install the app
        </Button>
      </section>
      {open ? <InstallAppDialog appName={appName} onClose={() => setOpen(false)} /> : null}
    </Card>
  );
}
