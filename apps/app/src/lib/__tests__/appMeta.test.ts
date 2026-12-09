import { afterEach, describe, expect, it } from 'vitest';
import { applyPracticeAppMeta } from '../appMeta';

const meta = (name: string) => document.head.querySelector<HTMLMetaElement>(`meta[name="${name}"]`)?.content;

afterEach(() => {
  document.head.querySelectorAll('meta[name="theme-color"], meta[name="apple-mobile-web-app-title"]').forEach((m) => m.remove());
});

describe('applyPracticeAppMeta', () => {
  it("uses the practice's colour and short name, adding the tags if missing", () => {
    applyPracticeAppMeta({ name: 'Smith Therapy and Counselling', shortName: 'Smith', primaryColor: '#0F3A53' });
    expect(meta('theme-color')).toBe('#0F3A53');
    expect(meta('apple-mobile-web-app-title')).toBe('Smith');
  });

  it('falls back to the name and leaves an unusable colour alone', () => {
    const existing = document.createElement('meta');
    existing.name = 'theme-color';
    existing.content = '#2A56A8';
    document.head.appendChild(existing);
    applyPracticeAppMeta({ name: 'Calm Minds', primaryColor: 'blue' });
    expect(meta('theme-color')).toBe('#2A56A8');
    expect(meta('apple-mobile-web-app-title')).toBe('Calm Minds');
  });
});
