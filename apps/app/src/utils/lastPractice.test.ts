import { beforeEach, describe, expect, it } from 'vitest';
import { lastPracticePortal, rememberPractice, setManyPractices } from './lastPractice';

describe('lastPractice', () => {
  beforeEach(() => localStorage.clear());

  it('has nothing to send a client to before a practice is known', () => {
    expect(lastPracticePortal()).toBeNull();
  });

  it("sends a client to their practice's portal, keeping the page they asked for", () => {
    rememberPractice('calm-minds');
    expect(lastPracticePortal()).toMatch(/^https?:\/\/calm-minds\.[^/]+\/portal$/);
    expect(lastPracticePortal('/portal/forms?x=1')).toMatch(/calm-minds\.[^/]+\/portal\/forms\?x=1$/);
  });

  it('never redirects to a stored value that is not a practice slug', () => {
    localStorage.setItem('therapysts:last-practice', 'evil.example/x');
    expect(lastPracticePortal()).toBeNull();
    rememberPractice('ok');
    expect(lastPracticePortal('//evil.example')).toMatch(/ok\.[^/]+\/portal$/);
  });

  it('a client of several practices signs out to Therapysts, not to one of them', () => {
    rememberPractice('calm-minds');
    setManyPractices(true);
    expect(lastPracticePortal()).toBeNull();
    setManyPractices(false);
    expect(lastPracticePortal()).toMatch(/calm-minds\./);
  });
});
