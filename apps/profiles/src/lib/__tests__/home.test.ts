import { describe, expect, it } from 'vitest';
import { DESK_FEATURES, DESK_TRUST, FOOTER_CREDIT, MAX_DESK_FEATURES, PROFILES_SHOWS } from '../home';

/**
 * The homes' lists and the footer line (A3, A5, A6). The pages themselves, in
 * a real browser, are checked by the accessibility suite: what is covered here
 * is the content rule that a component can quietly break.
 */
describe('home copy', () => {
  it('gives the Desk home eight features and no more', () => {
    expect(DESK_FEATURES.length).toBe(MAX_DESK_FEATURES);
    expect(new Set(DESK_FEATURES.map((f) => f.t)).size).toBe(DESK_FEATURES.length);
  });

  it('keeps every feature a title and one line', () => {
    for (const f of DESK_FEATURES) {
      expect(f.t.trim().length, 'title').toBeGreaterThan(0);
      expect(f.d.trim().length, `${f.t}'s line`).toBeGreaterThan(0);
      expect(f.d).not.toMatch(/\n/);
      expect(f.d.split(/\s+/).length, `${f.t}'s line stays short`).toBeLessThanOrEqual(22);
    }
  });

  it('lists the facts as plain, distinct phrases the pages render as list items', () => {
    for (const list of [PROFILES_SHOWS, DESK_TRUST]) {
      expect(list.length).toBeGreaterThanOrEqual(4);
      expect(new Set(list).size).toBe(list.length);
      for (const s of list) {
        expect(typeof s).toBe('string');
        expect(s.trim().length).toBeGreaterThan(0);
        // A list item is a phrase, not a sentence joined to the next one.
        expect(s).not.toMatch(/\s·\s/);
        expect(s).not.toMatch(/[.;]\s/);
      }
    }
  });

  it('credits the company as "by", not "Run by" (A5)', () => {
    expect(FOOTER_CREDIT).toBe('© Therapysts · by EDGD Media Digital Solutions Ltd');
    expect(FOOTER_CREDIT).not.toMatch(/Run by/i);
  });
});
