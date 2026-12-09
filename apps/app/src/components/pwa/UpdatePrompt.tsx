import { RefreshCw } from 'lucide-react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { Button } from '@therapysts/ui';

// How often an open app asks whether a new version has been deployed.
const CHECK_EVERY_MS = 30 * 60 * 1000;

/**
 * Registers the service worker and says when a new version is ready. The page
 * never reloads by itself: a deploy must not wipe a session note someone is
 * typing. "Reload" activates the new version; "Later" waits for the next
 * reload or the next time the app is opened.
 */
export function UpdatePrompt() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(swUrl, registration) {
      if (!registration) return;
      const check = async () => {
        if (registration.installing || !navigator.onLine) return;
        // The worker file is fetched fresh first, so a CDN copy can't hide a deploy.
        const res = await fetch(swUrl, { cache: 'no-store' }).catch(() => null);
        if (res?.status === 200) await registration.update().catch(() => undefined);
      };
      setInterval(check, CHECK_EVERY_MS);
      // Coming back to the app is the likeliest moment a deploy has happened.
      document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && void check());
    },
  });

  if (!needRefresh) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed z-[90] bottom-4 left-4 right-4 sm:left-auto sm:right-6 sm:bottom-6 sm:w-[380px] rounded-[16px] border border-[var(--desk-border)] bg-[var(--desk-card)] p-4 shadow-[0_8px_30px_rgba(15,27,51,.18)]"
    >
      <div className="flex items-start gap-3">
        <RefreshCw className="h-5 w-5 mt-0.5 shrink-0 text-[var(--brand-primary)]" aria-hidden="true" />
        <div className="min-w-0">
          <p className="text-[14px] font-bold text-[var(--desk-text)]">A new version is ready</p>
          <p className="mt-0.5 text-[13px] text-[var(--desk-text-muted)]">
            Save anything you are typing, then reload to get it.
          </p>
        </div>
      </div>
      <div className="mt-3 flex justify-end gap-2">
        <Button variant="ghost" size="sm" onClick={() => setNeedRefresh(false)}>
          Later
        </Button>
        <Button size="sm" onClick={() => void updateServiceWorker(true)}>
          Reload
        </Button>
      </div>
    </div>
  );
}
