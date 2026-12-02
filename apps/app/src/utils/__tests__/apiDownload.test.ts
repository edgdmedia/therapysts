import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mockFetch = vi.fn();
vi.stubGlobal('fetch', mockFetch);
vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: vi.fn(() => 'blob:mock'), revokeObjectURL: vi.fn() }));

// A spy we can reset each test
const linkClick = vi.fn();
const linkRemove = vi.fn();
// The last link created (so we can read link.download after apiDownload sets it)
let lastLink: Record<string, unknown> = {};
const makeLink = () => { lastLink = { click: linkClick, remove: linkRemove, style: {} }; return lastLink; };

// Patch createElement so it returns the mock link when asked for 'a'
const realCreate = document.createElement.bind(document);
document.createElement = vi.fn((tag: string) => {
  if (tag === 'a') return makeLink() as unknown as HTMLAnchorElement;
  return realCreate(tag);
});
// Patch body.appendChild to be a no-op
document.body.appendChild = vi.fn((x) => x);

const { apiDownload } = await import('../apiClient');

function okBlob() {
  return { ok: true, status: 200, blob: () => Promise.resolve(new Blob(['x'])), json: () => Promise.reject(new Error('not json')) };
}

beforeEach(() => {
  mockFetch.mockReset();
  linkClick.mockReset();
  linkRemove.mockReset();
  lastLink = {};
  document.createElement = vi.fn((tag: string) => {
    if (tag === 'a') return makeLink() as unknown as HTMLAnchorElement;
    return realCreate(tag);
  });
});

describe('apiDownload – GET (backward compatibility)', () => {
  it('calls fetch with GET, credentials and correct headers', async () => {
    mockFetch.mockResolvedValue(okBlob());
    await apiDownload('/v1/consents/export.csv', 'consents.csv');
    expect(mockFetch).toHaveBeenCalledTimes(1);
    const [url, init] = mockFetch.mock.calls[0] as [string, RequestInit];
    expect(url).toContain('/v1/consents/export.csv');
    expect(init.method).toBe('GET');
    expect(init.credentials).toBe('include');
  });

  it('clicks the download link with the given filename', async () => {
    mockFetch.mockResolvedValue(okBlob());
    await apiDownload('/v1/export.pdf', 'report.pdf');
    expect(lastLink.download).toBe('report.pdf');
    expect(linkClick).toHaveBeenCalled();
  });
});

describe('apiDownload – POST with body', () => {
  it('sends a POST with JSON body when body is provided', async () => {
    mockFetch.mockResolvedValue(okBlob());
    await apiDownload('/v1/documents/clients/1/summary.pdf', 'summary.pdf', {
      body: { reason: 'School referral', goals: [], standing: 'Improving' },
    });
    expect(mockFetch).toHaveBeenCalledTimes(1);
    const [url, init] = mockFetch.mock.calls[0] as [string, RequestInit & { headers: Record<string, string> }];
    expect(url).toContain('/v1/documents/clients/1/summary.pdf');
    expect(init.method).toBe('POST');
    expect(init.credentials).toBe('include');
    expect(init.headers['Content-Type']).toBe('application/json');
    expect(init.body).toBe(JSON.stringify({ reason: 'School referral', goals: [], standing: 'Improving' }));
  });

  it('includes the CSRF header on POST', async () => {
    // The memoryCsrfToken is set via setMemoryCsrfToken
    const { setMemoryCsrfToken } = await import('../apiClient');
    setMemoryCsrfToken('csrf-xyz');
    mockFetch.mockResolvedValue(okBlob());
    await apiDownload('/v1/documents/clients/1/parent-summary.pdf', 'parent.pdf', {
      body: { from: '2026-01-01', to: '2026-04-01', recipient: 'Mrs. A', progress: 'Good', tips: [] },
    });
    const [, init] = mockFetch.mock.calls[0] as [string, RequestInit & { headers: Record<string, string> }];
    expect(init.headers['X-CSRF-Token']).toBe('csrf-xyz');
    setMemoryCsrfToken(null as unknown as string); // reset
  });

  it('throws the API error message on 4xx', async () => {
    mockFetch.mockResolvedValue({
      ok: false,
      status: 400,
      json: () => Promise.resolve({ message: 'From must be before To' }),
    });
    await expect(
      apiDownload('/v1/documents/clients/1/summary.pdf', 'summary.pdf', { body: { reason: '', goals: [], standing: '' } }),
    ).rejects.toThrow('From must be before To');
  });

  it('refreshes and retries the POST once on 401', async () => {
    const { setMemoryCsrfToken } = await import('../apiClient');
    setMemoryCsrfToken(null as unknown as string);
    mockFetch
      // 1st: 401 on the original POST
      .mockResolvedValueOnce({ ok: false, status: 401, json: () => Promise.reject(new Error('no')), blob: () => Promise.reject(new Error('no')) })
      // 2nd: refresh succeeds
      .mockResolvedValueOnce({ ok: true, status: 200, json: () => Promise.resolve({ csrfToken: 'fresh' }) })
      // 3rd: retried POST succeeds
      .mockResolvedValueOnce(okBlob());
    await apiDownload('/v1/documents/clients/1/summary.pdf', 'summary.pdf', { body: { reason: 'x', goals: [], standing: 'y' } });
    expect(mockFetch.mock.calls[0][1].method).toBe('POST');
    expect(mockFetch.mock.calls[1][0]).toContain('/v1/auth/refresh');
    expect(mockFetch.mock.calls[2][0]).toContain('/v1/documents/clients/1/summary.pdf');
    expect(mockFetch.mock.calls[2][1].method).toBe('POST');
  });
});
