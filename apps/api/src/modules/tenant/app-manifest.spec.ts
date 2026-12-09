import { describe, expect, it } from 'vitest';
import sharp from 'sharp';
import { brandColor, iconVersion, inkOn, logoBytes, practiceManifest, renderAppIcon, shortNameOf, type PracticeAppInput } from './app-manifest';

const SMITH: PracticeAppInput = { name: 'Smith Therapy and Counselling', shortName: null, tagline: null, primaryColor: '#0F3A53', logoUrl: null };

describe("a practice's app manifest", () => {
  it("installs the portal under the practice's name and colour, with versioned icons", () => {
    const m = practiceManifest(SMITH);
    expect(m).toMatchObject({
      id: '/portal',
      name: 'Smith Therapy and Counselling',
      short_name: 'Smith',
      start_url: '/portal',
      scope: '/',
      display: 'standalone',
      theme_color: '#0F3A53',
      description: 'Book and manage your sessions with Smith Therapy and Counselling.',
    });
    const v = iconVersion(SMITH);
    expect(m.icons.map((i) => i.src)).toEqual([
      `/app-icon-192.png?v=${v}`,
      `/app-icon-512.png?v=${v}`,
      `/app-icon-192.png?v=${v}`,
      `/app-icon-512.png?v=${v}`,
    ]);
    expect(m.icons.map((i) => i.purpose)).toEqual(['any', 'any', 'maskable', 'maskable']);
    expect(m.shortcuts.map((s) => s.url)).toEqual(['/book', '/portal/sessions']);
  });

  it('uses the tagline, the chosen short name, and falls back to the default colour', () => {
    const m = practiceManifest({ ...SMITH, tagline: 'Calm, careful care', shortName: 'Smith', primaryColor: 'red; x' });
    expect(m.description).toBe('Calm, careful care');
    expect(m.short_name).toBe('Smith');
    expect(m.theme_color).toBe('#2A56A8');
  });

  it('a new logo, colour or name gives the icons a new address', () => {
    const v = iconVersion(SMITH);
    expect(iconVersion({ ...SMITH, primaryColor: '#123456' })).not.toBe(v);
    expect(iconVersion({ ...SMITH, logoUrl: 'data:image/png;base64,AAAA' })).not.toBe(v);
    expect(iconVersion({ ...SMITH, tagline: 'changes nothing visible' })).toBe(v);
  });

  it('short names keep whole words within about 12 characters', () => {
    expect(shortNameOf({ ...SMITH, name: 'Calm Minds' })).toBe('Calm Minds');
    expect(shortNameOf({ ...SMITH, name: 'Supercalifragilistic Practice' })).toBe('Supercalifragilistic');
  });
});

describe('the app icon', () => {
  it('uploaded logos are used; a logo given as an address is never fetched', () => {
    expect(logoBytes('data:image/png;base64,iVBORw0KGgo=')).toBeInstanceOf(Buffer);
    expect(logoBytes('https://example.com/logo.png')).toBeNull();
    expect(logoBytes(null)).toBeNull();
  });

  it('picks readable initials on light and dark colours', () => {
    expect(inkOn('#0F3A53')).toBe('#FFFFFF');
    expect(inkOn('#F5D547')).toBe('#0F1B33');
    expect(brandColor('#abcdef')).toBe('#abcdef');
  });

  it('draws initials on the brand colour when there is no logo', async () => {
    const png = await renderAppIcon(SMITH, 192);
    const meta = await sharp(png).metadata();
    expect([meta.format, meta.width, meta.height]).toEqual(['png', 192, 192]);
    const { data } = await sharp(png).raw().toBuffer({ resolveWithObject: true });
    expect([...data.subarray(0, 3)]).toEqual([0x0f, 0x3a, 0x53]); // corner: brand colour, full-bleed
  });

  it('puts an uploaded logo on white, inside the safe zone', async () => {
    const red = await sharp({ create: { width: 300, height: 100, channels: 4, background: '#FF0000' } }).png().toBuffer();
    const png = await renderAppIcon({ ...SMITH, logoUrl: `data:image/png;base64,${red.toString('base64')}` }, 512);
    const { data, info } = await sharp(png).raw().toBuffer({ resolveWithObject: true });
    const at = (x: number, y: number) => [...data.subarray((y * info.width + x) * info.channels, (y * info.width + x) * info.channels + 3)];
    expect(info.width).toBe(512);
    expect(at(0, 0)).toEqual([255, 255, 255]);
    expect(at(256, 256)).toEqual([255, 0, 0]);
    expect(at(60, 256)).toEqual([255, 255, 255]); // outside the middle 60%
  });

  it('an unreadable logo falls back to initials', async () => {
    const png = await renderAppIcon({ ...SMITH, logoUrl: 'data:image/png;base64,bm90IGFuIGltYWdl' }, 180);
    expect((await sharp(png).metadata()).width).toBe(180);
  });
});
