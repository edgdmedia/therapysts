import { describe, expect, it } from 'vitest';
import { sameOriginPath } from '../notificationUrl';

const HERE = 'https://smith.therapysts.app';

describe('sameOriginPath', () => {
  it('opens paths and full addresses on this site', () => {
    expect(sameOriginPath('/dashboard/sessions?id=4', HERE)).toBe('/dashboard/sessions?id=4');
    expect(sameOriginPath('https://smith.therapysts.app/portal#next', HERE)).toBe('/portal#next');
  });

  it('never opens another site from a notification', () => {
    expect(sameOriginPath('https://evil.example/phish', HERE)).toBe('/');
    expect(sameOriginPath('//evil.example/x', HERE)).toBe('/');
    expect(sameOriginPath('javascript:alert(1)', HERE)).toBe('/');
    expect(sameOriginPath('https://other.therapysts.app/portal', HERE)).toBe('/');
    expect(sameOriginPath(null, HERE)).toBe('/');
  });
});
