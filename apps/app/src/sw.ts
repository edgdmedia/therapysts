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
