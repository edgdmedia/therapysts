import { describe, expect, it } from 'vitest';
import { joinUrl } from '../profiles';

const APP = 'https://therapysts.app';

describe('joinUrl', () => {
  it('sends people to profile-first signup', () => {
    expect(joinUrl(APP, null)).toBe(`${APP}/signup?intent=profile`);
  });

  it('carries an address to claim from a not-found page', () => {
    expect(joinUrl(APP, 'Ada-Obi')).toBe(`${APP}/signup?intent=profile&handle=ada-obi`);
  });

  it('drops anything that is not a profile address', () => {
    expect(joinUrl(APP, 'a&intent=x')).toBe(`${APP}/signup?intent=profile`);
    expect(joinUrl(APP, '-bad-')).toBe(`${APP}/signup?intent=profile`);
  });
});
