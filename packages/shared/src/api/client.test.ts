import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, createApiClient, isStateChanging } from './client';

/**
 * The API client core, with no browser: what it sends, what it makes of the
 * answer, and what it does when the session has expired. The web app's own
 * adapter (apps/app/src/utils/apiClient.ts) is tested there.
 */

function reply(status: number, body: unknown = {}, headers: Record<string, string> = { 'Content-Type': 'application/json' }) {
  return Promise.resolve(new Response(JSON.stringify(body), { status, headers }));
}

function client(overrides: Partial<Parameters<typeof createApiClient>[0]> = {}) {
  const fetch = vi.fn(() => reply(200, { ok: true }));
  vi.stubGlobal('fetch', fetch);
  const api = createApiClient({ baseUrl: 'https://api.example.com', ...overrides });
  return { api, fetch };
}

afterEach(() => vi.unstubAllGlobals());

describe('requests', () => {
  it('sends a JSON body and parses the answer', async () => {
    const { api, fetch } = client();
    await expect(api.post('/v1/things', { name: 'Ada' })).resolves.toEqual({ ok: true });

    const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://api.example.com/v1/things');
    expect(init.method).toBe('POST');
    expect(init.body).toBe('{"name":"Ada"}');
    expect(init.headers).toMatchObject({ 'Content-Type': 'application/json' });
    expect(init.credentials).toBe('include');
  });

  it('sends no body on a GET, and the config headers on every request', async () => {
    const { api, fetch } = client({ headers: (method) => ({ 'X-Tenant-Slug': 'calm', 'X-Method': method }) });
    await api.get('/v1/tenant/brand');

    const [, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
    expect(init.body).toBeUndefined();
    expect(init.headers).toMatchObject({ 'X-Tenant-Slug': 'calm', 'X-Method': 'GET' });
  });

  it('lets a call add its own headers', async () => {
    const { api, fetch } = client();
    await api.get('/v1/x', { 'X-Tenant-Slug': 'other' });
    const [, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
    expect(init.headers).toMatchObject({ 'X-Tenant-Slug': 'other' });
  });

  it('returns undefined for 204 No Content', async () => {
    const { api } = client();
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(new Response(null, { status: 204 }))));
    await expect(api.delete('/v1/things/1')).resolves.toBeUndefined();
  });

  it('takes the message the API sent when a request fails', async () => {
    const { api } = client();
    vi.stubGlobal('fetch', vi.fn(() => reply(400, { message: 'That booking handle is taken.' })));
    const error = (await api.post('/v1/x', {}).catch((e) => e)) as ApiError;
    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(400);
    expect(error.message).toBe('That booking handle is taken.');
  });

  it('falls back to the status when the error body is not JSON', async () => {
    const { api } = client();
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(new Response('<html>', { status: 502 }))));
    await expect(api.get('/v1/x')).rejects.toThrow('API error 502');
  });
});

describe('the session', () => {
  it('refreshes once on a 401 and replays the request', async () => {
    const refresh = vi.fn().mockResolvedValue(true);
    let calls = 0;
    const fetch = vi.fn(() => (++calls === 1 ? reply(401) : reply(200, { ok: true })));
    vi.stubGlobal('fetch', fetch);
    const api = createApiClient({ baseUrl: '', refresh });

    await expect(api.get('/v1/things')).resolves.toEqual({ ok: true });
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('gives up after one replay, so a 401 loop cannot spin', async () => {
    const refresh = vi.fn().mockResolvedValue(true);
    const fetch = vi.fn(() => reply(401));
    vi.stubGlobal('fetch', fetch);
    const api = createApiClient({ baseUrl: '', refresh });

    await expect(api.get('/v1/things')).rejects.toBeInstanceOf(ApiError);
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('ends the session when the refresh fails', async () => {
    const onSessionExpired = vi.fn();
    const { api } = client({ refresh: vi.fn().mockResolvedValue(false), onSessionExpired });
    vi.stubGlobal('fetch', vi.fn(() => reply(401)));

    await expect(api.get('/v1/things')).rejects.toThrow('Your session has expired. Please sign in again.');
    expect(onSessionExpired).toHaveBeenCalledTimes(1);
  });

  it('never refreshes on the sign-in paths: a wrong password is not an expired session', async () => {
    const refresh = vi.fn().mockResolvedValue(true);
    const { api } = client({ refresh, noRefreshPaths: ['/v1/auth/login'] });
    vi.stubGlobal('fetch', vi.fn(() => reply(401, { message: 'Wrong password' })));

    await expect(api.post('/v1/auth/login', {})).rejects.toThrow('Wrong password');
    expect(refresh).not.toHaveBeenCalled();
  });
});

describe('a plan that does not cover the feature', () => {
  it('reports the entitlement and tells the config', async () => {
    const onEntitlementRequired = vi.fn();
    const { api } = client({ onEntitlementRequired });
    vi.stubGlobal('fetch', vi.fn(() => reply(402, {
      code: 'ENTITLEMENT_REQUIRED',
      requiredTier: 'PRO',
      feature: 'customDomain',
      scope: 'practice',
      message: 'Custom domain requires the Pro plan.',
    })));

    const error = (await api.get('/v1/x').catch((e) => e)) as ApiError;
    expect(error.entitlement).toEqual({
      requiredTier: 'PRO',
      feature: 'customDomain',
      scope: 'practice',
      message: 'Custom domain requires the Pro plan.',
    });
    expect(onEntitlementRequired).toHaveBeenCalledWith(error.entitlement);
  });

  it('is null on any other error', async () => {
    const { api } = client();
    vi.stubGlobal('fetch', vi.fn(() => reply(402, { code: 'SOMETHING_ELSE' })));
    const error = (await api.get('/v1/x').catch((e) => e)) as ApiError;
    expect(error.entitlement).toBeNull();
  });
});

describe('isStateChanging', () => {
  it('is true for anything that is not a read', () => {
    expect(isStateChanging('GET')).toBe(false);
    expect(isStateChanging('head')).toBe(false);
    expect(isStateChanging('POST')).toBe(true);
    expect(isStateChanging('patch')).toBe(true);
    expect(isStateChanging('DELETE')).toBe(true);
  });
});