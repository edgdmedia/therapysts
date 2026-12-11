/**
 * The navigation rules that hold wherever the app is drawn. The menus
 * themselves (which entries, which icons, which groups) stay in the web app's
 * shell, because they carry React icon components.
 */

export interface NavProfile {
  role?: string | null;
  type?: string | null;
  /** §6.8: PROFILE-first practices lead with the profile; practice features wait under "Set up booking". */
  onboardingIntent?: string | null;
}

/** Whether this practice signed up for a profile first and hasn't switched on booking yet (§6.8). */
export function isProfileFirst(profile: NavProfile | null | undefined): boolean {
  return profile?.onboardingIntent === 'PROFILE';
}

/** The nav entry a path belongs to: Overview only on itself, otherwise the longest matching prefix. */
export function activeNavKey(pathname: string, hrefs: string[]): string | undefined {
  const path = pathname === '/' ? '/dashboard' : pathname.replace(/\/+$/, '') || '/';
  let best: string | undefined;
  for (const href of hrefs) {
    const match = href === '/dashboard' ? path === href : path === href || path.startsWith(`${href}/`);
    if (match && (!best || href.length > best.length)) best = href;
  }
  return best;
}