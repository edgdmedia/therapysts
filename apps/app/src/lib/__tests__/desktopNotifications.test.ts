import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { announceNew, resetAnnounced } from '../desktopNotifications';

const item = (id: string, status = 'unread') => ({ id, title: `T${id}`, message: `M${id}`, status });
let shown: { title: string; body?: string }[];

beforeEach(() => {
  shown = [];
  resetAnnounced();
  vi.stubGlobal('Notification', function (this: unknown, title: string, o?: { body?: string }) {
    shown.push({ title, body: o?.body });
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  delete (window as any).__TAURI_INTERNALS__;
});

describe('announceNew', () => {
  it('in the desktop app: notices only what arrives after opening, once each', () => {
    (window as any).__TAURI_INTERNALS__ = {};
    announceNew([item('1'), item('2')]); // already unread when the app opened
    expect(shown).toEqual([]);
    announceNew([item('3'), item('1'), item('2')]);
    expect(shown).toEqual([{ title: 'T3', body: 'M3' }]);
    announceNew([item('3'), item('4', 'read')]);
    expect(shown).toHaveLength(1);
  });

  it('in a browser: does nothing (web push covers it there)', () => {
    announceNew([]);
    announceNew([item('9')]);
    expect(shown).toEqual([]);
  });
});
