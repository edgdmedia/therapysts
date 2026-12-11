/**
 * Practice homepage layout keys, in register order (classic/welcome/team/
 * menu/story). The register (labels/descriptions) lives in
 * packages/ui/src/brand/profileThemes.ts (PRACTICE_HOME_LAYOUTS); these keys
 * are here so the API can refuse an unknown one, mirroring
 * practitioner-profile/themes.ts. Adding a sixth layout: add its key here,
 * to the UI register, and a layout component in apps/app.
 */
export const HOME_LAYOUT_KEYS = ['classic', 'welcome', 'team', 'menu', 'story'] as const;
export type HomeLayoutKey = (typeof HOME_LAYOUT_KEYS)[number];
export const DEFAULT_HOME_LAYOUT: HomeLayoutKey = 'classic';

export function isHomeLayoutKey(value: unknown): value is HomeLayoutKey {
return typeof value === 'string' && (HOME_LAYOUT_KEYS as readonly string[]).includes(value);
}
