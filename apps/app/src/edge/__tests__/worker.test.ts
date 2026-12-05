import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import worker, { type Env } from '../worker';

const fetcher = (name: string) => ({ fetch: async () => new Response(name) });
const env: Env = { ASSETS: fetcher('app'), DESK_SITE: fetcher('desk'), APP_HOST: 'therapysts.app' };
const served = async (url: string) => (await worker.fetch(new Request(url), env)).text();

describe('app worker', () => {
  it('serves the Desk home on the app host', async () => {
    expect(await served('https://therapysts.app/')).toBe('desk');
    expect(await served('https://therapysts.app/pricing')).toBe('desk');
    expect(await served('https://therapysts.app/profiles')).toBe('desk');
  });

  it('runs first for every path the Desk pages need', () => {
    // Only these paths reach the worker; anything else gets the app's index.html,
    // which is how the home photos once failed to load on the app's domain.
    const config = readFileSync(resolve(__dirname, '../../../wrangler.jsonc'), 'utf8');
    const paths = JSON.parse(config.match(/"run_worker_first":\s*(\[[^\]]*\])/)![1]);
    expect(paths).toEqual(expect.arrayContaining(['/', '/pricing', '/profiles', '/_astro/*', '/home/*', '/themes.css']));
  });

  it('keeps the service worker from answering the Desk pages with the app shell', () => {
    // A returning visitor's service worker answered /profiles with index.html: the app's 404.
    const config = readFileSync(resolve(__dirname, '../../../wrangler.jsonc'), 'utf8');
    const pages = (JSON.parse(config.match(/"run_worker_first":\s*(\[[^\]]*\])/)![1]) as string[]).filter(
      (p) => !p.includes('*') && !p.includes('.'),
    );
    const vite = readFileSync(resolve(__dirname, '../../../vite.config.ts'), 'utf8');
    const denylist = [...vite.match(/navigateFallbackDenylist:\s*\[(.*)\]/)![1].matchAll(/\/(\^[^,]*?\$)\//g)].map(
      (m) => new RegExp(m[1]),
    );
    for (const page of pages) expect(denylist.some((re) => re.test(page)), page).toBe(true);
  });

  it('serves /index.html itself, so the service worker caches the app shell', () => {
    // auto-trailing-slash redirects /index.html to /, which is the Desk home here.
    const config = readFileSync(resolve(__dirname, '../../../wrangler.jsonc'), 'utf8');
    expect(config).toMatch(/"html_handling":\s*"none"/);
  });

  it('keeps a practice page (fetched through workers.dev) as the app', async () => {
    expect(await served('https://therapysts-app.therapysts.workers.dev/')).toBe('app');
  });
});
