/// <reference lib="webworker" />
/**
 * The app's service worker (vite-plugin-pwa, injectManifest).
 *
 * It caches only the app's own built files, so the app opens instantly and
 * still opens with no connection. It never caches API answers: client
 * records, notes and payments are not kept on the device, which matters on a
 * shared or lost computer. Offline, pages open but say they need the internet
 * (OfflineBanner) instead of showing stale data.
 */
import { setCacheNameDetails } from 'workbox-core';
import { cleanupOutdatedCaches, createHandlerBoundToURL, matchPrecache, precacheAndRoute } from 'workbox-precaching';
import { NavigationRoute, registerRoute, setCatchHandler } from 'workbox-routing';
import { sameOriginPath } from './lib/notificationUrl';

declare let self: ServiceWorkerGlobalScope;

// Same name as before the move to injectManifest, so installed apps keep their cache.
setCacheNameDetails({ prefix: 'therapysts-shell-v2' });

// Otherwise the precache answers / with index.html before the denylist below
// is checked, and the Desk home on the app's own host would be the app shell.
precacheAndRoute(self.__WB_MANIFEST, { directoryIndex: null });
cleanupOutdatedCaches();

/**
 * Navigations the app shell must not answer:
 * - /api on a practice's custom domain is the client API (tenant router, spec §6.16);
 *   an iCal download link must reach it.
 * - On the app's own host, /, /pricing and /profiles are the Desk site
 *   (src/edge/worker.ts, wrangler.jsonc run_worker_first). Keep in step with
 *   run_worker_first's page paths.
 */
const NAVIGATION_DENYLIST = [/^\/api(\/|$)/, /^\/((pricing|profiles)\/?)?$/];

registerRoute(new NavigationRoute(createHandlerBoundToURL('index.html'), { denylist: NAVIGATION_DENYLIST }));

// A page the shell does not answer (the Desk site, say) that fails for want of
// a connection gets the offline page, not the browser's error screen.
setCatchHandler(async ({ request }) => {
  if (request.mode === 'navigate') {
    const offline = await matchPrecache('offline.html');
    if (offline) return offline;
  }
  return Response.error();
});

// "New version ready" (UpdatePrompt): the new worker waits until the person
// chooses to reload, so nothing they are typing is lost to a deploy.
self.addEventListener('message', (event) => {
  if (event.data?.type === 'SKIP_WAITING') void self.skipWaiting();
});

/** What the push channel sends (apps/api push.channel.ts). */
interface PushPayload {
  title?: string;
  message?: string;
  link?: string | null;
  data?: Record<string, unknown>;
}

self.addEventListener('push', (event) => {
  let payload: PushPayload = {};
  try {
    payload = event.data?.json() ?? {};
  } catch {
    payload = { title: event.data?.text() };
  }
  const url = sameOriginPath(payload.link, self.location.origin);
  event.waitUntil(
    self.registration.showNotification(payload.title || 'New notification', {
      body: payload.message || '',
      // On a practice's address the router answers this with the practice's icon.
      icon: '/apple-touch-icon.png',
      badge: '/badge-96.png',
      // One notice per thing: a second push about the same page replaces the first.
      tag: url,
      data: { url },
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = (event.notification.data as { url?: string } | null)?.url || '/';
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      // Reuse an open window of the app rather than stacking new ones.
      const open = windows.find((w) => new URL(w.url).origin === self.location.origin);
      if (open) {
        await open.focus();
        if ('navigate' in open) await open.navigate(url).catch(() => undefined);
        return;
      }
      await self.clients.openWindow(url);
    })(),
  );
});
