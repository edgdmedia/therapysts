import { describe, expect, it } from 'vitest';
import { FOOTER_CREDIT } from '../home';

describe('footer credit (A5)', () => {
  it('credits the company as "by", not "Run by"', () => {
    expect(FOOTER_CREDIT).toBe('© Therapysts · by EDGD Media Digital Solutions Ltd');
    expect(FOOTER_CREDIT).not.toMatch(/Run by/i);
  });
});
