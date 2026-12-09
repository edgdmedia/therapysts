import { useSyncExternalStore } from 'react';
import { isDesktopApp } from './desktop';

/**
 * Installing the app (PWA). Chrome, Edge and Android fire `beforeinstallprompt`
 * once, early, and only that event can open their install window, so it is
 * caught here at load (main.tsx imports this module) and kept for the
 * "Install app" button. iPhone and iPad never fire it: Safari installs from
 * Share > Add to Home Screen, so those get written steps instead.
 */
interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

/**
 * - installed: already running as the installed app
 * - prompt: this browser can install with one click
 * - ios: iPhone/iPad, install from the Share menu
 * - manual: no install window here (Firefox, or the browser has not offered
 *   one yet); the dialog says which browsers can
 */
export type InstallState = 'installed' | 'prompt' | 'ios' | 'manual';

let deferred: BeforeInstallPromptEvent | null = null;
let installedNow = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    // Keep the browser's mini-bar quiet; the app offers install itself.
    e.preventDefault();
    deferred = e as BeforeInstallPromptEvent;
    emit();
  });
  window.addEventListener('appinstalled', () => {
    deferred = null;
    installedNow = true;
    emit();
  });
}

export function isStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia?.('(display-mode: standalone)').matches ||
    // iOS Safari's own flag for a home-screen app
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

export function isIOS(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent;
  // iPadOS reports itself as a Mac; touch tells them apart.
  return /iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
}

export function installState(): InstallState {
  if (installedNow || isStandalone() || isDesktopApp()) return 'installed';
  if (deferred) return 'prompt';
  if (isIOS()) return 'ios';
  return 'manual';
}

/** Opens the browser's install window. Resolves true if the person installed. */
export async function promptInstall(): Promise<boolean> {
  const event = deferred;
  if (!event) return false;
  // The event can be used once.
  deferred = null;
  emit();
  await event.prompt();
  const { outcome } = await event.userChoice;
  return outcome === 'accepted';
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useInstallState(): InstallState {
  return useSyncExternalStore(subscribe, installState, () => 'manual');
}
