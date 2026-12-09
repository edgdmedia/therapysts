import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('web-push', () => ({ setVapidDetails: vi.fn(), sendNotification: vi.fn().mockResolvedValue({}) }));
import * as webpush from 'web-push';
import { PushChannel, assertPushSubscription } from './push.channel';

const P256DH = 'B' + 'A'.repeat(86);
const AUTH = 'A'.repeat(22);
const ok = (endpoint: string) => ({ endpoint, p256dh: P256DH, auth: AUTH });

describe('assertPushSubscription', () => {
  it('accepts the push services browsers use', () => {
    for (const e of [
      'https://fcm.googleapis.com/fcm/send/abc:def',
      'https://web.push.apple.com/QAbc',
      'https://updates.push.services.mozilla.com/wpush/v2/gAAA',
      'https://wns2-par02p.notify.windows.com/w/?token=BQYAAA',
    ]) {
      expect(() => assertPushSubscription(ok(e)), e).not.toThrow();
    }
  });

  it('refuses any other address, so the server never calls it', () => {
    for (const e of [
      'http://fcm.googleapis.com/fcm/send/x',
      'https://fcm.googleapis.com:8443/fcm/send/x',
      'https://169.254.169.254/latest/meta-data',
      'https://localhost/x',
      'https://fcm.googleapis.com.evil.example/x',
      'https://evilpush.apple.com.example/x',
      'not a url',
      `https://fcm.googleapis.com/${'x'.repeat(2100)}`,
    ]) {
      expect(() => assertPushSubscription(ok(e)), e).toThrow('not one we can send to');
    }
  });

  it('checks the keys look like subscription keys', () => {
    const e = 'https://fcm.googleapis.com/fcm/send/x';
    expect(() => assertPushSubscription({ endpoint: e, p256dh: 'short', auth: AUTH })).toThrow('p256dh');
    expect(() => assertPushSubscription({ endpoint: e, p256dh: P256DH, auth: 'has spaces in it!!!!' })).toThrow('auth');
    expect(() => assertPushSubscription(null)).toThrow();
  });
});

describe('PushChannel.send', () => {
  const env = { ...process.env };
  afterEach(() => {
    process.env = { ...env };
    vi.clearAllMocks();
  });

  it('switches off a stored subscription that is not a push service, without calling it', async () => {
    process.env.VAPID_SUBJECT = 'mailto:ops@example.com';
    process.env.VAPID_PUBLIC_KEY = 'pub';
    process.env.VAPID_PRIVATE_KEY = 'priv';
    const update = vi.fn().mockResolvedValue({});
    const prisma: any = {
      webPushSubscription: {
        findMany: vi.fn().mockResolvedValue([
          { id: 1n, ...ok('https://10.0.0.5/internal') },
          { id: 2n, ...ok('https://fcm.googleapis.com/fcm/send/real') },
        ]),
        update,
      },
    };
    const channel = new PushChannel(prisma);
    const result = await channel.send({ profileId: 5n, tenantId: 1n }, { type: 't', title: 'New booking', message: 'Tue 10:00', link: '/dashboard/sessions' });
    expect(result.success).toBe(true);
    expect(webpush.sendNotification).toHaveBeenCalledTimes(1);
    expect((webpush.sendNotification as any).mock.calls[0][0].endpoint).toBe('https://fcm.googleapis.com/fcm/send/real');
    expect(update).toHaveBeenCalledWith({ where: { id: 1n }, data: { isActive: false, lastError: 'Not a push service address' } });
  });
});
