/** Where the desktop app opens. */
export const DESK_URL = 'https://therapysts.app/dashboard';
const PROBE_URL = 'https://therapysts.app/manifest.webmanifest';

/**
 * Opens the Desk once it can be reached; until then shows the offline note and
 * tries again every `retryMs`, at once when the computer is back online, and
 * when the person presses Try again. Returns a function that stops it.
 */
export function connect({ fetch, open, show, onOnline, retryMs = 15000, timeoutMs = 8000, setTimer = setTimeout, clearTimer = clearTimeout }) {
  let timer = null;
  let stopped = false;
  let trying = false;

  async function attempt() {
    if (stopped || trying) return;
    trying = true;
    clearTimer(timer);
    show('connecting');
    try {
      // Opaque (no-cors): this page is not the Desk's origin, so it can only
      // learn whether the Desk answered, which is the question.
      await fetch(PROBE_URL, { mode: 'no-cors', cache: 'no-store', signal: AbortSignal.timeout(timeoutMs) });
      stopped = true;
      open(DESK_URL);
    } catch {
      show('offline');
      timer = setTimer(attempt, retryMs);
    } finally {
      trying = false;
    }
  }

  onOnline(attempt);
  attempt();
  return { retry: attempt, stop: () => { stopped = true; clearTimer(timer); } };
}
