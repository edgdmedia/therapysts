import { useSyncExternalStore } from 'react';
import { WifiOff } from 'lucide-react';

function subscribe(listener: () => void) {
  window.addEventListener('online', listener);
  window.addEventListener('offline', listener);
  return () => {
    window.removeEventListener('online', listener);
    window.removeEventListener('offline', listener);
  };
}

export function useOnline(): boolean {
  return useSyncExternalStore(subscribe, () => navigator.onLine, () => true);
}

/**
 * Shown across the top while the device has no connection. The app keeps no
 * copy of client records on the device, so offline it can open but not load
 * or save anything; this says so before someone types a note that can't save.
 */
export function OfflineBanner() {
  const online = useOnline();
  if (online) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed top-0 inset-x-0 z-[95] flex items-center justify-center gap-2 bg-[var(--desk-sidebar)] px-4 py-2 text-[13px] font-semibold text-white"
    >
      <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
      You are offline. Nothing can load or save until the connection is back.
    </div>
  );
}
