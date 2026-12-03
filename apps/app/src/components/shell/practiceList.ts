import { api } from '../../utils/apiClient';

export type MyPractice = { profileId: string; name: string; slug: string; logoUrl: string | null; role: string; current: boolean };

/**
 * The practices someone belongs to, kept in this browser so the switcher
 * opens at once; refreshed from the API each time. Names and roles only,
 * never anything about clients. Cleared on sign-out.
 */
const KEY = 'therapysts:my-practices:v1';

export function cachedPractices(): MyPractice[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

// Several parts of a page ask at once (switcher, menu, pages); one request serves them.
let inflight: Promise<unknown> | null = null;

export async function loadPractices(): Promise<MyPractice[]> {
  inflight ??= api.get<MyPractice[]>('/v1/auth/practices').finally(() => {
    inflight = null;
  });
  const list = await inflight;
  const rows = Array.isArray(list) ? list : [];
  try {
    localStorage.setItem(KEY, JSON.stringify(rows));
  } catch {
    /* storage full or blocked: the switcher still works from the API */
  }
  return rows;
}

export function forgetPractices() {
  try {
    localStorage.removeItem(KEY);
    localStorage.removeItem('therapysts:all-practices');
  } catch {
    /* nothing to forget */
  }
}
