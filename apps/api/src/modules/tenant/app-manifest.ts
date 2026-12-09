import { createHash } from 'node:crypto';
import type { Resvg as ResvgType } from '@resvg/resvg-js';
import type satoriType from 'satori';
import type sharpType from 'sharp';
import { lazyModule } from '../../common/lazy-module';
import { loadFonts } from '../practitioner-profile/share/preview-image';
import { initialsOf } from '../practitioner-profile/profile-preview.job';

/**
 * A practice's installable app (PWA). On a practice's address the tenant
 * router serves /manifest.webmanifest and the icons from here, so a client who
 * installs the portal gets the practice's name, colour and logo on their home
 * screen, not Therapysts.
 */

/** 180: iPhone home screen. 192 and 512: Android and desktop. */
export const APP_ICON_SIZES = [180, 192, 512] as const;
export type AppIconSize = (typeof APP_ICON_SIZES)[number];

export interface PracticeAppInput {
  name: string;
  shortName: string | null;
  tagline: string | null;
  primaryColor: string | null;
  /** The stored logo: a data: image URL (uploads) or an https URL (older practices). */
  logoUrl: string | null;
}

const HEX = /^#[0-9a-f]{6}$/i;
const DEFAULT_COLOR = '#2A56A8';
const DATA_IMAGE = /^data:image\/(png|jpeg|gif|webp|svg\+xml);base64,([A-Za-z0-9+/=]+)$/;

export const brandColor = (c: string | null): string => (c && HEX.test(c.trim()) ? c.trim() : DEFAULT_COLOR);

/** The uploaded logo's bytes. A logo given as an address is not fetched (it could point anywhere); initials are drawn instead. */
export function logoBytes(logoUrl: string | null): Buffer | null {
  const m = logoUrl?.trim().match(DATA_IMAGE);
  return m ? Buffer.from(m[2], 'base64') : null;
}

/** Changes whenever the icon would look different, so icon URLs can be cached for good. */
export function iconVersion(p: PracticeAppInput): string {
  return createHash('sha1')
    .update([p.name, brandColor(p.primaryColor), p.logoUrl ?? ''].join('\u0000'))
    .digest('hex')
    .slice(0, 10);
}

/** Home-screen labels show about 12 characters; a longer name is cut on a word. */
export function shortNameOf(p: PracticeAppInput): string {
  const chosen = p.shortName?.trim();
  if (chosen) return chosen.slice(0, 24);
  const name = p.name.trim();
  if (name.length <= 12) return name;
  const words = name.split(/\s+/);
  let out = words[0];
  for (const w of words.slice(1)) {
    if (`${out} ${w}`.length > 12) break;
    out = `${out} ${w}`;
  }
  return out.slice(0, 24);
}

export function practiceManifest(p: PracticeAppInput) {
  const v = iconVersion(p);
  const icon = (size: AppIconSize, purpose: 'any' | 'maskable') => ({
    src: `/app-icon-${size}.png?v=${v}`,
    sizes: `${size}x${size}`,
    type: 'image/png',
    purpose,
  });
  return {
    // The portal is what a client installs; the booking page is one tap away.
    id: '/portal',
    name: p.name.trim(),
    short_name: shortNameOf(p),
    description: p.tagline?.trim() || `Book and manage your sessions with ${p.name.trim()}.`,
    lang: 'en',
    dir: 'ltr',
    start_url: '/portal',
    scope: '/',
    display: 'standalone',
    orientation: 'any',
    theme_color: brandColor(p.primaryColor),
    background_color: '#FFFFFF',
    categories: ['health', 'medical'],
    // The icon is full-bleed with the mark inside the safe zone, so it serves as both.
    icons: [icon(192, 'any'), icon(512, 'any'), icon(192, 'maskable'), icon(512, 'maskable')],
    shortcuts: [
      { name: 'Book a session', url: '/book' },
      { name: 'My sessions', url: '/portal/sessions' },
    ],
  };
}

/** Black or white, whichever reads better on the colour (WCAG relative luminance). */
export function inkOn(hex: string): '#FFFFFF' | '#0F1B33' {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  // Contrast with white is 1.05/(lum+0.05); with near-black about (lum+0.05)/0.05.
  return 1.05 / (lum + 0.05) >= (lum + 0.05) / 0.05 ? '#FFFFFF' : '#0F1B33';
}

const loadSharp = lazyModule<typeof sharpType>(() => import('sharp'));
const loadSatori = lazyModule<typeof satoriType>(() => import('satori'));
const loadResvg = lazyModule<typeof ResvgType>(() => import('@resvg/resvg-js'), (m) => m.Resvg);

/**
 * The practice's app icon: a full square (each platform applies its own
 * rounding or shape). With a logo, the logo on white inside the central safe
 * zone, since logos are drawn for light backgrounds; without one, the
 * practice's initials on its brand colour.
 */
export async function renderAppIcon(p: PracticeAppInput, size: AppIconSize): Promise<Buffer> {
  const sharp = await loadSharp();
  const logo = logoBytes(p.logoUrl);
  if (logo) {
    // The mark sits in the middle 60%: inside the circle Android may crop to.
    const inner = Math.round(size * 0.6);
    try {
      const fitted = await sharp(logo, { density: 300 })
        .resize(inner, inner, { fit: 'contain', background: { r: 255, g: 255, b: 255, alpha: 0 } })
        .png()
        .toBuffer();
      return await sharp({ create: { width: size, height: size, channels: 4, background: '#FFFFFF' } })
        .composite([{ input: fitted, gravity: 'centre' }])
        .png()
        .toBuffer();
    } catch {
      // An unreadable logo falls through to initials rather than failing the install.
    }
  }
  const color = brandColor(p.primaryColor);
  const [satori, Resvg] = await Promise.all([loadSatori(), loadResvg()]);
  const initials = initialsOf(p.name) || p.name.trim().charAt(0).toUpperCase() || 'T';
  const svg = await satori(
    {
      type: 'div',
      props: {
        style: {
          width: size,
          height: size,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: color,
          color: inkOn(color),
          fontFamily: 'Figtree',
          fontWeight: 800,
          fontSize: Math.round(size * (initials.length > 1 ? 0.3 : 0.38)),
          letterSpacing: '-0.02em',
        },
        children: initials,
      },
    } as any,
    { width: size, height: size, fonts: loadFonts() },
  );
  return Buffer.from(new Resvg(svg, { fitTo: { mode: 'width', value: size } }).render().asPng());
}
