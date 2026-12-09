import { BadRequestException, Injectable } from '@nestjs/common';
import * as webpush from 'web-push';
import { PrismaService } from '../../../common/prisma/prisma.service';
import {
  ChannelKey,
  ChannelRecipient,
  ChannelPayload,
  DeliveryResult,
  NotificationChannel,
} from './notification.channel';

/**
 * Web Push channel. Wired only when VAPID_* env vars are set (and the frontend
 * has registered a service worker + subscription). Subscriptions live in
 * WebPushSubscription; dead subscriptions (404/410) are deactivated.
 */
@Injectable()
export class PushChannel implements NotificationChannel {
  readonly key: ChannelKey = 'push';

  constructor(private readonly prisma: PrismaService) {
    const subject = process.env.VAPID_SUBJECT;
    const publicKey = process.env.VAPID_PUBLIC_KEY;
    const privateKey = process.env.VAPID_PRIVATE_KEY;
    if (subject && publicKey && privateKey) {
      webpush.setVapidDetails(subject, publicKey, privateKey);
    }
  }

  isWired(): boolean {
    return !!(
      process.env.VAPID_SUBJECT &&
      process.env.VAPID_PUBLIC_KEY &&
      process.env.VAPID_PRIVATE_KEY
    );
  }

  getPublicKey(): string | null {
    return process.env.VAPID_PUBLIC_KEY || null;
  }

  async send(recipient: ChannelRecipient, payload: ChannelPayload): Promise<DeliveryResult> {
    if (!this.isWired()) return { success: false, error: 'Push not wired (VAPID keys missing)' };

    const subs = await this.prisma.webPushSubscription.findMany({
      where: { profileId: recipient.profileId, tenantId: recipient.tenantId, isActive: true },
    });
    if (subs.length === 0) return { success: true, skipped: true, error: 'No push subscriptions' };

    let sent = 0;
    for (const sub of subs) {
      try {
        // Rows saved before endpoints were checked are checked here, never called blind.
        assertPushSubscription(sub);
      } catch {
        await this.prisma.webPushSubscription.update({ where: { id: sub.id }, data: { isActive: false, lastError: 'Not a push service address' } });
        continue;
      }
      try {
        await webpush.sendNotification(
          { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
          JSON.stringify({
            title: payload.title,
            message: payload.message,
            link: payload.link ?? null,
            actionLabel: payload.actionLabel ?? null,
            data: payload.data ?? {},
            timestamp: Date.now(),
          }),
        );
        sent += 1;
        await this.prisma.webPushSubscription.update({
          where: { id: sub.id },
          data: { lastSentAt: new Date(), lastError: null },
        });
      } catch (e: any) {
        const code = e?.statusCode;
        if (code === 404 || code === 410) {
          await this.prisma.webPushSubscription.update({
            where: { id: sub.id },
            data: { isActive: false, lastError: 'Subscription no longer valid' },
          });
        } else {
          await this.prisma.webPushSubscription.update({
            where: { id: sub.id },
            data: { lastError: e?.message ?? 'Push delivery failed' },
          });
        }
      }
    }
    return sent > 0 ? { success: true } : { success: false, error: 'Push delivery failed' };
  }
}

/**
 * The push services browsers use. Sending a push is a request from our server
 * to the endpoint, so an endpoint anywhere else (an internal address, say)
 * is refused rather than called.
 */
const PUSH_SERVICE_HOSTS = [
  /^fcm\.googleapis\.com$/, // Chrome, Edge on Android, Samsung
  /^(?:[a-z0-9-]+\.)*push\.apple\.com$/, // Safari, iPhone (web.push.apple.com)
  /^updates\.push\.services\.mozilla\.com$/, // Firefox
  /^(?:[a-z0-9-]+\.)*notify\.windows\.com$/, // Edge on Windows (wns2-*.notify.windows.com)
];
// Base64url keys: p256dh is a 65-byte point (87 chars), auth 16 bytes (22 chars).
const B64URL = /^[A-Za-z0-9_-]+={0,2}$/;

export function assertPushSubscription(dto: { endpoint?: unknown; p256dh?: unknown; auth?: unknown } | null | undefined): void {
  const { endpoint, p256dh, auth } = dto ?? {};
  let url: URL | null = null;
  try {
    url = typeof endpoint === 'string' && endpoint.length <= 2048 ? new URL(endpoint) : null;
  } catch {
    url = null;
  }
  if (!url || url.protocol !== 'https:' || url.port !== '' || !PUSH_SERVICE_HOSTS.some((h) => h.test(url!.hostname))) {
    throw new BadRequestException('This browser push address is not one we can send to');
  }
  if (typeof p256dh !== 'string' || p256dh.length < 80 || p256dh.length > 100 || !B64URL.test(p256dh)) {
    throw new BadRequestException('p256dh must be the subscription key');
  }
  if (typeof auth !== 'string' || auth.length < 16 || auth.length > 32 || !B64URL.test(auth)) {
    throw new BadRequestException('auth must be the subscription secret');
  }
}
