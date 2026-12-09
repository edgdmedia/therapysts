import { api, apiRequest } from '../utils/apiClient';
import { isIOS, isStandalone } from './install';
import { isDesktopApp } from './desktop';

/**
 * Push notifications on this device. A device is registered for the person
 * signed in on it; signing out removes it (AuthContext), so a shared computer
 * never shows the last person's notifications.
 *
 * - unsupported: this browser has no push
 * - needs-install: iPhone/iPad, where push works only in the installed app
 * - unavailable: the server has no push keys configured
 * - blocked: the person said no in the browser; only browser settings can undo it
 * - off / on: whether this device is registered
 * - desktop: the desktop app, which shows notifications itself while it runs
 */
export type PushState = 'desktop' | 'unsupported' | 'needs-install' | 'unavailable' | 'blocked' | 'off' | 'on';

const supported = () =>
  typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

async function currentSubscription(): Promise<PushSubscription | null> {
  if (!supported()) return null;
  const registration = await navigator.serviceWorker.getRegistration();
  return (await registration?.pushManager.getSubscription()) ?? null;
}

async function publicKey(): Promise<string | null> {
  return (await api.get<{ key: string | null }>('/v1/notifications/push/key'))?.key ?? null;
}

export async function pushState(): Promise<PushState> {
  if (isDesktopApp()) return 'desktop';
  if (!supported()) return isIOS() && !isStandalone() ? 'needs-install' : 'unsupported';
  if (!(await publicKey().catch(() => null))) return 'unavailable';
  if (Notification.permission === 'denied') return 'blocked';
  return (await currentSubscription()) ? 'on' : 'off';
}

/** The VAPID key as the bytes pushManager.subscribe expects. */
export function keyBytes(base64url: string): Uint8Array {
  const base64 = (base64url + '='.repeat((4 - (base64url.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/');
  return Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
}

/** Asks permission (must run from a click) and registers this device. */
export async function enablePush(): Promise<PushState> {
  if (!supported()) return pushState();
  const key = await publicKey();
  if (!key) return 'unavailable';
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') return permission === 'denied' ? 'blocked' : 'off';
  const registration = await navigator.serviceWorker.ready;
  const subscription =
    (await registration.pushManager.getSubscription()) ??
    (await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(key) as BufferSource }));
  const json = subscription.toJSON();
  await api.post('/v1/notifications/push/subscribe', {
    endpoint: subscription.endpoint,
    p256dh: json.keys?.p256dh,
    auth: json.keys?.auth,
  });
  return 'on';
}

/** Unregisters this device, on the server and in the browser. Never throws: it also runs on sign-out. */
export async function disablePush(): Promise<void> {
  const subscription = await currentSubscription().catch(() => null);
  if (!subscription) return;
  await apiRequest('/v1/notifications/push/subscribe', { method: 'DELETE', body: { endpoint: subscription.endpoint } }).catch(() => undefined);
  await subscription.unsubscribe().catch(() => undefined);
}
