import { describe, expect, it, vi } from 'vitest';
import { profilesConfig } from '../config';
import { NAME_MAX, parseDownloadForm, sendDownload } from '../resourceDownload';

const config = profilesConfig({ API_URL: 'https://api.example.test' });
const form = (entries: Record<string, string>) => {
  const data = new FormData();
  for (const [k, v] of Object.entries(entries)) data.set(k, v);
  return data;
};
const checked = { name: 'Ada', email: 'ada@example.com', marketingConsent: false, website: '' };

describe('resource download form', () => {
  it('accepts a name and email, and takes consent only from the ticked box', () => {
    expect(parseDownloadForm(form({ name: ' Ada ', email: ' ada@example.com ' }))).toEqual({ form: checked, error: null });
    expect(parseDownloadForm(form({ name: 'Ada', email: 'ada@example.com', updates: 'yes' })).form.marketingConsent).toBe(true);
  });

  it('explains a missing or over-long name and a bad email, keeping what was typed', () => {
    expect(parseDownloadForm(form({ email: 'ada@example.com' })).error).toMatch(/name/);
    expect(parseDownloadForm(form({ name: 'x'.repeat(NAME_MAX + 1), email: 'ada@example.com' })).error).toMatch(/name/);
    expect(parseDownloadForm(form({ name: 'Ada', email: 'ada@' }))).toMatchObject({ form: { name: 'Ada', email: 'ada@' }, error: expect.stringMatching(/email/) });
  });
});

describe('sending it to the API', () => {
  it('posts the form with its source, and the honeypot so the API can drop it', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(new Response(null, { status: 202 }));
    await expect(sendDownload(config, 'close-your-year-well', { ...checked, website: 'spam' }, fetchImpl)).resolves.toBe('sent');
    const [url, init] = fetchImpl.mock.calls[0];
    expect(url).toBe('https://api.example.test/v1/resource-downloads');
    expect(JSON.parse(init.body)).toEqual({ ...checked, website: 'spam', source: 'close-your-year-well' });
  });

  it('maps API answers and network failures to outcomes', async () => {
    const answer = (status: number) => vi.fn().mockResolvedValue(new Response(null, { status }));
    await expect(sendDownload(config, 's', checked, answer(429))).resolves.toBe('limited');
    await expect(sendDownload(config, 's', checked, answer(400))).resolves.toBe('invalid');
    await expect(sendDownload(config, 's', checked, answer(404))).resolves.toBe('error');
    await expect(sendDownload(config, 's', checked, vi.fn().mockRejectedValue(new Error('down')))).resolves.toBe('error');
  });
});
