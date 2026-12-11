import { describe, expect, it } from 'vitest';
import { isPracticeSlug, lastPracticePortalFor } from './lastPractice';

const bookingUrl = (slug: string) => `https://${slug}.therapysts.app`;

describe('lastPracticePortalFor', () => {
  it('has nothing to send a client to before a practice is known', () => {
    expect(lastPracticePortalFor(null, false, bookingUrl)).toBeNull();
  });

  it("sends a client to their practice's portal, keeping the page they asked for", () => {
    expect(lastPracticePortalFor('calm-minds', false, bookingUrl)).toBe('https://calm-minds.therapysts.app/portal');
    expect(lastPracticePortalFor('calm-minds', false, bookingUrl, '/portal/forms?x=1')).toBe(
      'https://calm-minds.therapysts.app/portal/forms?x=1',
    );
  });

  it('never redirects to a stored value that is not a practice slug', () => {
    expect(lastPracticePortalFor('evil.example/x', false, bookingUrl)).toBeNull();
    expect(lastPracticePortalFor('ok', false, bookingUrl, '//evil.example')).toBe('https://ok.therapysts.app/portal');
  });

  it('a client of several practices signs out to Therapysts, not to one of them', () => {
    expect(lastPracticePortalFor('calm-minds', true, bookingUrl)).toBeNull();
  });
});

describe('isPracticeSlug', () => {
  it.each(['calm-minds', 'a', 'dr-smith-2'])('accepts %s', (slug) => expect(isPracticeSlug(slug)).toBe(true));
  it.each(['', 'Calm', '-calm', 'calm-', 'calm.minds', 'calm/minds', null])('rejects %s', (slug) =>
    expect(isPracticeSlug(slug as string | null)).toBe(false),
  );
});