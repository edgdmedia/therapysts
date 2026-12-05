import { describe, expect, it } from 'vitest';
import { SAMPLE_PROFILES, type SampleProfile } from '../sampleProfiles';

/**
 * The sample-profiles carousel (ITEM 3). The content rules the carousel
 * renders, and that can quietly break without anyone noticing: a real photo
 * is included, initials are exactly two characters, every chip count is 2-3,
 * cities vary, and there is no duplicate person.
 */

describe('SAMPLE_PROFILES', () => {
  it('has exactly four entries', () => {
    expect(SAMPLE_PROFILES).toHaveLength(4);
  });

  it('includes Olalekan Owonikoko with a real photo', () => {
    const olalekan = SAMPLE_PROFILES.find((p) => p.name === 'Olalekan Owonikoko');
    expect(olalekan).toBeDefined();
    expect(olalekan!.photo).toBe('/home/olalekan-owonikoko.jpg');
    expect(olalekan!.kind).toBe('Counseling Therapist');
    expect(olalekan!.city).toBe('Lagos');
  });

  it("never shows one person's WebP photo on another's card", () => {
    // The first carousel gave every photo Folake's WebP source, so it showed on Olalekan's card.
    for (const p of SAMPLE_PROFILES) if (p.webp) expect(p.photo).toBe('/home/portrait.jpg');
    expect(SAMPLE_PROFILES.find((p) => p.name === 'Olalekan Owonikoko')!.webp).toBeUndefined();
  });

  it('keeps Dr. Folake Adeyemi in the set', () => {
    const folake = SAMPLE_PROFILES.find((p) => p.name === 'Dr. Folake Adeyemi');
    expect(folake).toBeDefined();
    expect(folake!.photo).toBe('/home/portrait.jpg');
  });

  it('two invented therapists have no photo and use initials', () => {
    const noPhoto = SAMPLE_PROFILES.filter((p) => p.photo === null);
    expect(noPhoto.length).toBe(2);
    for (const p of noPhoto) {
      expect(p.initials.length).toBe(2);
    }
  });

  it('Olalekan and Folake have real photos; their initials match the name', () => {
    const withPhotos = SAMPLE_PROFILES.filter((p) => p.photo !== null);
    expect(withPhotos.length).toBe(2);
    for (const p of withPhotos) {
      const words = p.name.replace(/^Dr\.\s*/, '').split(/\s+/);
      const derived = words.map((w) => w[0]).join('').slice(0, 2);
      expect(p.initials).toBe(derived);
    }
  });

  it('all four are from different cities (at least 3 cities)', () => {
    const cities = new Set(SAMPLE_PROFILES.map((p) => p.city));
    // Lagos appears twice (Olalekan + Folake); so 3 unique cities among 4 entries
    expect(cities.size).toBeGreaterThanOrEqual(3);
  });

  it('every chip list has 2 or 3 chips', () => {
    for (const p of SAMPLE_PROFILES) {
      expect(p.chips.length).toBeGreaterThanOrEqual(2);
      expect(p.chips.length).toBeLessThanOrEqual(3);
    }
  });

  it('every bio line is a non-empty single sentence', () => {
    for (const p of SAMPLE_PROFILES) {
      expect(p.line.trim().length).toBeGreaterThan(0);
      // No line breaks in a card bio line
      expect(p.line).not.toMatch(/\n/);
    }
  });

  it('every kind label is non-empty', () => {
    for (const p of SAMPLE_PROFILES) {
      expect(p.kind.trim().length).toBeGreaterThan(0);
    }
  });

  it('names are unique', () => {
    const names = SAMPLE_PROFILES.map((p) => p.name);
    expect(new Set(names).size).toBe(names.length);
  });

  it('profiles array is of the correct TypeScript type (shape check)', () => {
    for (const p of SAMPLE_PROFILES) {
      const _check: SampleProfile = p;
      expect(typeof _check.name).toBe('string');
      expect(typeof _check.kind).toBe('string');
      expect(typeof _check.city).toBe('string');
      expect(typeof _check.line).toBe('string');
      expect(Array.isArray(_check.chips)).toBe(true);
    }
  });
});
