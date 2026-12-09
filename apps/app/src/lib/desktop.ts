/** Running inside the Therapysts Desk desktop app (apps/desktop), not a browser. */
export function isDesktopApp(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

/** The desktop app's downloads: the latest release lists the Mac, Windows and Linux installers. */
export const DESKTOP_DOWNLOAD_URL = 'https://github.com/edgdmedia/therapysts/releases/latest';

/** A computer's browser (not a phone or tablet), where the desktop app can be offered. */
export function isComputer(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent;
  if (/Android|iPhone|iPad|iPod|Mobile/i.test(ua)) return false;
  // iPadOS reports itself as a Mac; a touch screen gives it away.
  return !(/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
}
