import { Injectable, Logger } from '@nestjs/common';
import { ResendClient } from './resend.client';
import { addressOf, type OutgoingEmail } from './outgoing-email';
import type { MailTransport, ProviderKey } from './transports/mail-transport';
import { ResendTransport } from './transports/resend.transport';
import { SmtpTransport } from './transports/smtp.transport';
import { PreviewTransport } from './transports/preview.transport';

export { addressOf, formatSender } from './outgoing-email';

export interface MailSendResult {
  sent: boolean;
  log_only?: boolean;
  preview?: boolean;
  messageId?: string | null;
  /** Sent through the SMTP fallback because the main provider failed. */
  fallback?: boolean;
}

/**
 * The last step of sending an email: delivery. The email arrives packaged,
 * with its sender already decided (SenderIdentityService) and its content
 * rendered (EmailChannel); this only hands it to the configured provider.
 *
 * Provider, in order of preference:
 *   1. Resend, when RESEND_API_KEY is set (can send from practices' verified domains).
 *   2. SMTP, when SMTP_HOST/USER/PASS (or MAIL_HOST/USER/PASS) are set.
 *   3. Preview: nothing is configured, so the email is logged instead.
 *
 * With both Resend and SMTP set, SMTP is the fallback: an email Resend fails
 * to take (outage, rejected key, network) goes out through SMTP instead, so a
 * booking confirmation or sign-in code is not lost to one provider's bad hour.
 */
@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly transport: MailTransport;
  private readonly resendClient: ResendClient | null = null;
  private readonly fallback: MailTransport | null = null;
  /** The address the fallback sends as: Gmail rewrites any From that is not its own account or a verified alias. */
  private readonly fallbackAddress: string | null = null;

  constructor() {
    const env = process.env;
    const smtpHost = env.SMTP_HOST || env.MAIL_HOST || '';
    const smtpUser = env.SMTP_USER || env.MAIL_USER || '';
    const smtpPass = env.SMTP_PASS || env.MAIL_PASS || '';

    const smtpConfigured = Boolean(smtpHost && smtpUser && smtpPass);
    const port = Number(env.SMTP_PORT || env.MAIL_PORT || 465);
    const smtp = () => new SmtpTransport({ host: smtpHost, port, secure: env.SMTP_SECURE === 'true' || port === 465, user: smtpUser, pass: smtpPass });

    if (env.RESEND_API_KEY) {
      this.resendClient = new ResendClient(env.RESEND_API_KEY);
      this.transport = new ResendTransport(this.resendClient);
      this.logger.log('Email via Resend');
      if (smtpConfigured) {
        this.fallback = smtp();
        this.fallbackAddress = addressOf(env.SMTP_FROM || smtpUser);
        this.logger.log(`Email fallback via SMTP ${smtpHost}:${port} as ${this.fallbackAddress}`);
      }
    } else if (smtpConfigured) {
      this.transport = smtp();
      this.logger.log(`Email via SMTP ${smtpHost}:${port}`);
    } else {
      this.transport = new PreviewTransport();
      this.logger.warn('Neither RESEND_API_KEY nor SMTP_HOST/USER/PASS is set — emails run in PREVIEW mode and are logged to the console.');
    }
  }

  provider(): ProviderKey {
    return this.transport.key;
  }

  isConfigured(): boolean {
    return this.transport.key !== 'preview';
  }

  /** Whether the active provider can send from a practice's own verified domain. */
  canSignForDomains(): boolean {
    return this.transport.canSignForDomains;
  }

  /** The Resend client, for managing practices' sending domains. Null when Resend is not configured. */
  resend(): ResendClient | null {
    return this.resendClient;
  }

  async deliver(email: OutgoingEmail): Promise<MailSendResult> {
    if (process.env.EMAIL_LOG_ONLY === 'true') return { sent: false, log_only: true };
    let result: Awaited<ReturnType<MailTransport['send']>>;
    try {
      result = await this.transport.send(email);
    } catch (err) {
      if (!this.fallback || !this.fallbackAddress) throw err;
      this.logger.warn(`${this.transport.key} could not send "${email.subject}": ${(err as Error).message}. Sending through the SMTP fallback.`);
      // Same name, the fallback account's address; replies still go where they would have.
      result = await this.fallback.send({
        ...email,
        from: { ...email.from, address: this.fallbackAddress },
        replyTo: email.replyTo ?? (email.from.address !== this.fallbackAddress ? email.from.address : undefined),
      });
      return { sent: true, messageId: result.messageId, fallback: true };
    }
    if (result.preview) return { sent: false, preview: true };
    return { sent: true, messageId: result.messageId };
  }
}
