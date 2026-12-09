import { isDesktopApp } from './desktop';

interface Item {
  id: string;
  title: string;
  message: string;
  status: string;
}

// Shared by every bell on the page, so one notification shows once.
const seen = new Set<string>();
let primed = false;

/**
 * In the desktop app, a notification that arrives while it runs becomes a
 * native one (the app's notification plugin answers the page's
 * `Notification`). Items already unread when the app opened are not repeated:
 * the first list only marks what is there.
 */
export function announceNew(items: Item[]): void {
  if (!isDesktopApp() || typeof Notification === 'undefined') return;
  const fresh = items.filter((i) => i.status === 'unread' && !seen.has(i.id));
  for (const i of items) seen.add(i.id);
  if (!primed) {
    primed = true;
    return;
  }
  for (const i of fresh) {
    try {
      new Notification(i.title, { body: i.message });
    } catch {
      // A notice that cannot be shown is still in the bell.
    }
  }
}

/** Tests only. */
export function resetAnnounced(): void {
  seen.clear();
  primed = false;
}
