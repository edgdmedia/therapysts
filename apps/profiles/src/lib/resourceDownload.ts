import type { ProfilesConfig } from './config';

/**
 * The form in front of a free resource. It posts to this site (it works
 * without JavaScript); the Worker checks it, limits each visitor, and forwards
 * it to the API server to server, as the report form does (report.ts).
 */
export const NAME_MAX = 120;
export const EMAIL_MAX = 254;

export interface DownloadForm {
  name: string;
  email: string;
  marketingConsent: boolean;
  /** Honeypot: hidden from people, filled in by bots. */
  website: string;
}

/** The form as typed, with what's wrong with it, if anything. */
export function parseDownloadForm(data: FormData): { form: DownloadForm; error: string | null } {
  const text = (field: string) => String(data.get(field) ?? '').trim();
  const form = { name: text('name'), email: text('email'), marketingConsent: data.get('updates') === 'yes', website: text('website') };
  let error: string | null = null;
  if (!form.name) error = 'Enter your name.';
  else if (form.name.length > NAME_MAX) error = `Keep your name to ${NAME_MAX} characters or fewer.`;
  else if (form.email.length > EMAIL_MAX || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) error = 'Enter a valid email address, like name@example.com.';
  return { form, error };
}

export type DownloadOutcome = 'sent' | 'limited' | 'invalid' | 'error';

/** Forward a checked form to the API. `fetchImpl` is the network, so tests can stand in for it. */
export async function sendDownload(config: ProfilesConfig, source: string, form: DownloadForm, fetchImpl: typeof fetch = fetch): Promise<DownloadOutcome> {
  let res: Response;
  try {
    res = await fetchImpl(`${config.apiOrigin}/v1/resource-downloads`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ ...form, source }),
      redirect: 'manual',
    });
  } catch {
    return 'error';
  }
  if (res.status === 202) return 'sent';
  if (res.status === 429) return 'limited';
  if (res.status === 400) return 'invalid';
  return 'error';
}

export const DOWNLOAD_MESSAGES: Record<Exclude<DownloadOutcome, 'sent'>, string> = {
  limited: 'Too many tries from your connection just now. Please try again in a few minutes.',
  invalid: 'We couldn’t accept that. Check your name and email and try again.',
  error: 'Something went wrong on our side. Please try again in a few minutes.',
};
