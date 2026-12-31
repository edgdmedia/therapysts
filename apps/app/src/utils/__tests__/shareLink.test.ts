import { describe, expect, it } from 'vitest';
import { practiceBookingUrl } from '../apiClient';
import { shareLink, straightToBookingLink } from '../shareLink';

describe('the one link a practice gives clients', () => {
  it("is the therapist's profile when the profile is the page", () => {
    expect(shareLink({ slug: 'ada', share: { kind: 'PROFILE', handle: 'ada-obi' } })).toBe('https://therapysts.com/ada-obi');
  });

  it('is the practice address, or its own domain once connected', () => {
    expect(shareLink({ slug: 'calm', share: { kind: 'PRACTICE' } })).toBe(practiceBookingUrl('calm'));
    expect(shareLink({ slug: 'ada', customDomain: 'book.ada.ng', customDomainStatus: 'ACTIVE', share: { kind: 'PRACTICE' } })).toBe('https://book.ada.ng');
  });

  it('falls back to the practice address when the API does not say', () => {
    expect(shareLink({ slug: 'ada' })).toBe(practiceBookingUrl('ada'));
  });

  it('always books on the practice address', () => {
    expect(straightToBookingLink({ slug: 'ada', share: { kind: 'PROFILE', handle: 'ada-obi' } })).toBe(`${practiceBookingUrl('ada')}/book`);
  });
});
