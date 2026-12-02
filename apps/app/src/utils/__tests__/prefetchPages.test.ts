import { afterEach, describe, expect, it, vi } from 'vitest';
import { __resetPrefetch, prefetchMainPages } from '../prefetchPages';

afterEach(() => {
  __resetPrefetch();
  vi.useRealTimers();
  delete (navigator as any).connection;
});

describe('prefetchMainPages', () => {
  it('loads each page in turn, once, when the browser is idle', async () => {
    vi.useFakeTimers();
    const order: string[] = [];
    const page = (name: string) => () => { order.push(name); return Promise.resolve(); };
    expect(prefetchMainPages([page('a'), page('b'), page('c')])).toBe(true);
    expect(order).toEqual([]); // nothing before idle
    for (let i = 0; i < 6; i++) await vi.runOnlyPendingTimersAsync();
    expect(order).toEqual(['a', 'b', 'c']);
    expect(prefetchMainPages([page('again')])).toBe(false);
  });

  it('keeps going past a page that fails to load', async () => {
    vi.useFakeTimers();
    const loaded: string[] = [];
    prefetchMainPages([() => Promise.reject(new Error('offline')), () => { loaded.push('b'); return Promise.resolve(); }]);
    for (let i = 0; i < 6; i++) await vi.runOnlyPendingTimersAsync();
    expect(loaded).toEqual(['b']);
  });

  it('does nothing on a data-saving or 2G connection', () => {
    (navigator as any).connection = { saveData: true };
    expect(prefetchMainPages([() => Promise.resolve()])).toBe(false);
    (navigator as any).connection = { effectiveType: 'slow-2g' };
    expect(prefetchMainPages([() => Promise.resolve()])).toBe(false);
  });
});
