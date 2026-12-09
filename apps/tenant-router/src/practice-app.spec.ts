import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import worker, { type Env } from './index';
import { practiceAppApiPath } from './practice-app';

const ENV: Env = {
  APEX_HOST: 'therapysts.app',
  ORIGIN_HOST: 'therapysts-app.workers.dev',
  MARKETING_URL: 'https://therapysts.app',
  API_BASE: 'https://api.therapysts.app',
};

function memoryCache() {
  const store = new Map<string, Response>();
  return {
    match: vi.fn(async (req: Request) => store.get(req.url)?.clone()),
    put: vi.fn(async (req: Request, res: Response) => void store.set(req.url, res)),
  };
}

const EXISTS = () => new Response(JSON.stringify({ exists: true, active: true }), { headers: { 'content-type': 'application/json' } });
const MANIFEST = () =>
  new Response(JSON.stringify({ name: 'Smith Therapy', start_url: '/portal' }), {
    headers: { 'content-type': 'application/manifest+json', 'cache-control': 'public, max-age=300', 'set-cookie': 'x=1' },
  });

describe("a practice's installable app", () => {
  let cache: ReturnType<typeof memoryCache>;
  beforeEach(() => {
    cache = memoryCache();
    vi.stubGlobal('caches', { default: cache });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('maps the manifest and icon paths to the API, and nothing else', () => {
    expect(practiceAppApiPath('/manifest.webmanifest', 'smith.therapysts.app')).toBe('/v1/tenant/public/app-manifest/smith.therapysts.app');
    expect(practiceAppApiPath('/apple-touch-icon.png', 'care.example.com')).toBe('/v1/tenant/public/app-icon/care.example.com/180');
    expect(practiceAppApiPath('/app-icon-512.png', 'smith.therapysts.app')).toBe('/v1/tenant/public/app-icon/smith.therapysts.app/512');
    expect(practiceAppApiPath('/app-icon-64.png', 'smith.therapysts.app')).toBeNull();
    expect(practiceAppApiPath('/portal', 'smith.therapysts.app')).toBeNull();
  });

  it("serves the practice's manifest on its address, passing only safe headers, and caches it", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input instanceof Request ? input.url : input);
      if (url.includes('/public/exists/')) return EXISTS();
      if (url.endsWith('/public/app-manifest/smith.therapysts.app')) return MANIFEST();
      throw new Error(`unexpected ${url}`);
    });
    vi.stubGlobal('fetch', fetchMock);
    const res = await worker.fetch(new Request('https://smith.therapysts.app/manifest.webmanifest'), ENV);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ name: 'Smith Therapy', start_url: '/portal' });
    expect(res.headers.get('content-type')).toBe('application/manifest+json');
    expect(res.headers.get('set-cookie')).toBeNull();
    expect(cache.put).toHaveBeenCalled();

    // Second time: from the edge cache, no API call for the manifest.
    const before = fetchMock.mock.calls.filter((c) => String(c[0]).includes('app-manifest')).length;
    const again = await worker.fetch(new Request('https://smith.therapysts.app/manifest.webmanifest'), ENV);
    expect(((await again.json()) as { name: string }).name).toBe('Smith Therapy');
    expect(fetchMock.mock.calls.filter((c) => String(c[0]).includes('app-manifest')).length).toBe(before);
  });

  it('never serves the staff manifest on a practice address when the API is down', async () => {
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input instanceof Request ? input.url : input);
      if (url.includes('/public/exists/')) return EXISTS();
      return new Response('down', { status: 502 });
    }));
    const res = await worker.fetch(new Request('https://smith.therapysts.app/manifest.webmanifest'), ENV);
    expect(res.status).toBe(503);
  });

  it("an icon the API can't give falls back to the bundle's own", async () => {
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input instanceof Request ? input.url : input);
      if (url.includes('/public/exists/')) return EXISTS();
      if (url.includes('/app-icon/')) return new Response('down', { status: 500 });
      return new Response('bundle icon', { status: 200, headers: { 'content-type': 'image/png' } });
    }));
    const res = await worker.fetch(new Request('https://smith.therapysts.app/apple-touch-icon.png'), ENV);
    expect(await res.text()).toBe('bundle icon');
  });
});
