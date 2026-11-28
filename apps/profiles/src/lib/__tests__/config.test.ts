import { describe, expect, it } from 'vitest';
import { profilesConfig, siteLinks } from '../config';

const config = profilesConfig({ PROFILE_PUBLIC_URL: 'https://therapysts.com', APP_URL: 'https://therapysts.app' });

describe('siteLinks', () => {
  it('keeps both homes on the profiles site, sending app pages to the app', () => {
    const links = siteLinks(new URL('https://therapysts.com/desk'), config);
    expect(links.onDesk).toBe(false);
    expect([links.profilesHome, links.deskHome]).toEqual(['/', '/desk']);
    expect(links.app('/signup')).toBe('https://therapysts.app/signup');
    expect(links.profiles('/join')).toBe('/join');
  });

  it('keeps both homes on the app, sending the profile signup to the profiles site', () => {
    const links = siteLinks(new URL('https://therapysts.app/profiles'), config);
    expect(links.onDesk).toBe(true);
    expect([links.profilesHome, links.deskHome]).toEqual(['/profiles', '/']);
    expect(links.app('/signup')).toBe('/signup');
    expect(links.profiles('/join')).toBe('https://therapysts.com/join');
  });
});
