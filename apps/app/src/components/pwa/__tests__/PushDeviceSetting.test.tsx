import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

const apiGet = vi.fn();
const apiPost = vi.fn();
const apiRequest = vi.fn();
vi.mock('../../../utils/apiClient', () => ({
  api: { get: (...a: unknown[]) => apiGet(...a), post: (...a: unknown[]) => apiPost(...a) },
  apiRequest: (...a: unknown[]) => apiRequest(...a),
}));

import { PushDeviceSetting } from '../PushDeviceSetting';
import { keyBytes } from '../../../lib/push';

// A real-shaped VAPID public key (65 bytes, base64url).
const KEY = 'BEl62iUYgUivxIkv69yViEuiBIa-Ib9-SkvMeAtA3LFgDzkrxZJjSgSnfckjBJuBkr3qBUYIHBQFLXYp5Nksh8U';

function fakeSubscription(endpoint = 'https://fcm.googleapis.com/fcm/send/abc') {
  return {
    endpoint,
    toJSON: () => ({ endpoint, keys: { p256dh: 'P'.repeat(87), auth: 'A'.repeat(22) } }),
    unsubscribe: vi.fn().mockResolvedValue(true),
  };
}

function setup({ permission = 'default', subscribed = false, granted = 'granted' } = {}) {
  let current: ReturnType<typeof fakeSubscription> | null = subscribed ? fakeSubscription() : null;
  const pushManager = {
    getSubscription: vi.fn(async () => current),
    subscribe: vi.fn(async () => (current = fakeSubscription())),
  };
  const registration = { pushManager };
  Object.defineProperty(navigator, 'serviceWorker', {
    configurable: true,
    value: { getRegistration: vi.fn(async () => registration), ready: Promise.resolve(registration) },
  });
  vi.stubGlobal('PushManager', function PushManager() {});
  const Notification = { permission, requestPermission: vi.fn(async () => granted) };
  vi.stubGlobal('Notification', Notification);
  return { pushManager, Notification, current: () => current };
}

beforeEach(() => {
  apiGet.mockResolvedValue({ key: KEY });
  apiPost.mockResolvedValue({ id: '1', isActive: true });
  apiRequest.mockResolvedValue({ updated: 1 });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
  delete (navigator as any).serviceWorker;
});

describe('PushDeviceSetting', () => {
  it('turning it on asks permission, subscribes with the server key, and registers the device', async () => {
    const { pushManager, Notification } = setup();
    render(<PushDeviceSetting />);
    const toggle = await screen.findByRole('switch', { name: 'Notifications on this device' });
    expect(toggle.getAttribute('aria-checked')).toBe('false');
    fireEvent.click(toggle);
    await waitFor(() => expect(toggle.getAttribute('aria-checked')).toBe('true'));
    expect(Notification.requestPermission).toHaveBeenCalled();
    expect(pushManager.subscribe).toHaveBeenCalledWith({ userVisibleOnly: true, applicationServerKey: keyBytes(KEY) });
    expect(apiPost).toHaveBeenCalledWith('/v1/notifications/push/subscribe', {
      endpoint: 'https://fcm.googleapis.com/fcm/send/abc',
      p256dh: 'P'.repeat(87),
      auth: 'A'.repeat(22),
    });
  });

  it('turning it off removes the device on the server and in the browser', async () => {
    const { current } = setup({ permission: 'granted', subscribed: true });
    const sub = current()!;
    render(<PushDeviceSetting />);
    const toggle = await screen.findByRole('switch');
    expect(toggle.getAttribute('aria-checked')).toBe('true');
    fireEvent.click(toggle);
    await waitFor(() => expect(toggle.getAttribute('aria-checked')).toBe('false'));
    expect(apiRequest).toHaveBeenCalledWith('/v1/notifications/push/subscribe', { method: 'DELETE', body: { endpoint: sub.endpoint } });
    expect(sub.unsubscribe).toHaveBeenCalled();
  });

  it('saying no in the browser shows how to undo it, with no switch', async () => {
    setup({ granted: 'denied' });
    render(<PushDeviceSetting />);
    fireEvent.click(await screen.findByRole('switch'));
    expect(await screen.findByText(/blocked for this site/)).toBeTruthy();
    expect(screen.queryByRole('switch')).toBeNull();
    expect(apiPost).not.toHaveBeenCalled();
  });

  it('says so when the server has no push keys', async () => {
    setup();
    apiGet.mockResolvedValue({ key: null });
    render(<PushDeviceSetting />);
    expect(await screen.findByText(/not available right now/)).toBeTruthy();
    expect(screen.queryByRole('switch')).toBeNull();
  });

  it('the desktop app explains it shows notifications itself', async () => {
    (window as any).__TAURI_INTERNALS__ = {};
    render(<PushDeviceSetting />);
    expect(await screen.findByText(/desktop app shows a notice/)).toBeTruthy();
    expect(screen.queryByRole('switch')).toBeNull();
    delete (window as any).__TAURI_INTERNALS__;
  });

  it('a browser without push says it cannot', async () => {
    render(<PushDeviceSetting />);
    expect(await screen.findByText(/cannot show notifications/)).toBeTruthy();
  });

  it('keyBytes decodes the base64url key to its 65 bytes', () => {
    const bytes = keyBytes(KEY);
    expect(bytes.length).toBe(65);
    expect(bytes[0]).toBe(4);
  });
});
