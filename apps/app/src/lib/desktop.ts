/** Running inside the Therapysts Desk desktop app (apps/desktop), not a browser. */
export function isDesktopApp(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

/** Our download page: one button for this computer, the rest listed below it. */
export const DESKTOP_DOWNLOAD_PAGE = '/download';

/**
 * shortcut: the Mac app is signed ad hoc until the release has an Apple
 * Developer ID (the APPLE_* secrets in release.yml), and macOS refuses to open
 * it. Set true once a release is notarized; until then Macs are not offered it.
 */
export const MAC_APP_SIGNED = false;

// The release job uploads a copy of each installer under these fixed names (release.yml, installers).
const LATEST = 'https://github.com/edgdmedia/therapysts/releases/latest/download';
export const DESKTOP_INSTALLERS = {
  macAppleChip: `${LATEST}/Therapysts-Desk-mac-apple-chip.dmg`,
  macIntel: `${LATEST}/Therapysts-Desk-mac-intel.dmg`,
  windows: `${LATEST}/Therapysts-Desk-windows.exe`,
  linuxAppImage: `${LATEST}/Therapysts-Desk-linux.AppImage`,
  linuxDeb: `${LATEST}/Therapysts-Desk-linux.deb`,
} as const;

export type DesktopPlatform = 'mac' | 'windows' | 'linux';

/** Which computer this is, or null for a phone, a tablet or one we don't build for. */
export function desktopPlatform(): DesktopPlatform | null {
  if (!isComputer()) return null;
  const ua = navigator.userAgent;
  if (/Macintosh|Mac OS X/.test(ua)) return 'mac';
  if (/Windows/.test(ua)) return 'windows';
  if (/Linux|X11/.test(ua) && !/CrOS/.test(ua)) return 'linux';
  return null;
}

/** Whether to offer the desktop app on this computer at all. */
export function desktopOffered(): boolean {
  const platform = desktopPlatform();
  return platform !== null && (platform !== 'mac' || MAC_APP_SIGNED);
}

/** A computer's browser (not a phone or tablet), where the desktop app can be offered. */
export function isComputer(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent;
  if (/Android|iPhone|iPad|iPod|Mobile/i.test(ua)) return false;
  // iPadOS reports itself as a Mac; a touch screen gives it away.
  return !(/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
}
