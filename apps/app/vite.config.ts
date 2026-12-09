import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { readFileSync } from 'node:fs';

// The product version (repo root package.json, bumped by scripts/release.mjs).
const { version } = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8'));

export default defineConfig({
  define: { __APP_VERSION__: JSON.stringify(version) },
  plugins: [
    react(),
    VitePWA({
      // Our own worker (src/sw.ts): no API caching, an offline page, and
      // updates that wait for the person to reload (UpdatePrompt).
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.ts',
      registerType: 'prompt',
      // UpdatePrompt registers the worker; no separate registerSW.js.
      injectRegister: false,
      injectManifest: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2}'],
      },
      includeAssets: ['favicon.svg', 'favicon.ico', 'apple-touch-icon.png', 'offline.html'],
      // On a practice's address the tenant router answers /manifest.webmanifest
      // with that practice's own (name, colours, icon), so clients install
      // the practice, not Therapysts. This one is the staff app's.
      manifest: {
        id: '/dashboard',
        name: 'Therapysts Desk',
        short_name: 'Therapysts',
        description: 'Run your therapy practice: schedule, clients, sessions, notes and payments.',
        lang: 'en',
        dir: 'ltr',
        start_url: '/dashboard',
        scope: '/',
        display: 'standalone',
        orientation: 'any',
        theme_color: '#2A56A8',
        background_color: '#F8FAFC',
        categories: ['medical', 'productivity', 'business'],
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: '/maskable-192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
          { src: '/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          { src: '/favicon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
        ],
        shortcuts: [
          { name: 'Schedule', url: '/dashboard/schedule', icons: [{ src: '/maskable-192.png', sizes: '192x192' }] },
          { name: 'Sessions', url: '/dashboard/sessions', icons: [{ src: '/maskable-192.png', sizes: '192x192' }] },
          { name: 'Clients', url: '/dashboard/clients', icons: [{ src: '/maskable-192.png', sizes: '192x192' }] },
        ],
      },
      devOptions: { enabled: false },
    }),
  ],
  server: {
    port: 5173,
    // In development the API is reached through this server, so every page
    // (app.localhost, a practice's *.localhost booking host) talks to it on its
    // own origin. Calling the API on another *.localhost host is cross-site:
    // the browser drops the session and CSRF cookies, and booking failed with
    // "Your session has expired". Production is one site under the tenant root domain.
    proxy: {
      '/v1': { target: process.env.API_PROXY_TARGET ?? 'http://localhost:3099', changeOrigin: false },
    },
  },
});
