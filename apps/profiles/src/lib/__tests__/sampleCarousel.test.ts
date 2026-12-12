import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/*
 * ITEM 3 — the sample-profile carousel's markup and styles. There is no
 * component-render harness on the profiles site, so these guard the things
 * that would quietly regress: the direction controls keep their aria labels,
 * each card names itself, the card stays script-free (§4.3), and the CSS
 * keeps the pause-on-hover/focus and reduced-motion rules.
 */
const component = readFileSync(resolve(__dirname, '../../components/SampleProfileCard.astro'), 'utf8');
const css = readFileSync(resolve(__dirname, '../../styles/profile.css'), 'utf8');

describe('SampleProfileCard carousel', () => {
  it('is announced as a carousel region', () => {
    expect(component).toContain('role="region"');
    expect(component).toContain('aria-roledescription="carousel"');
    expect(component).toContain('aria-label="Sample therapist profiles"');
  });

  it('names every direction control, with text rather than aria-label (not allowed on a <label>)', () => {
    expect(component).toContain('<span class="sr-only">Previous profile</span>');
    expect(component).toContain('<span class="sr-only">Next profile</span>');
    expect(component).not.toMatch(/<label[^>]*aria-label/);
  });

  it('labels every dot and radio', () => {
    // The dot label and the radio carry the profile's name and position.
    expect(component).toMatch(/class="carousel-dot"[^>]*><span class="sr-only">\{`Profile \$\{i \+ 1\}: \$\{p\.name\}`\}/);
    expect(component).toMatch(/aria-label=\{`Show profile \$\{i \+ 1\}: \$\{p\.name\}`\}/);
  });

  it('renders each sample profile, using its own WebP only', () => {
    expect(component).toContain('SAMPLE_PROFILES');
    expect(component).toContain('{p.webp && <source type="image/webp" srcset={p.webp} />}');
    expect(component).toContain('{p.initials}');
  });

  it('ships no client script and no inline style (§4.3)', () => {
    expect(component).not.toMatch(/<script\b/);
    expect(component).not.toMatch(/<style\b|\sstyle=/);
  });

  it('keeps the carousel keyboard-operable through real radio inputs', () => {
    expect(component).toMatch(/type="radio"/);
    expect(component).toContain('name="sample-slide"');
  });
});

describe('sample carousel styles', () => {
  it('starts on the first profile and never moves on its own', () => {
    expect(component).toContain('checked={i === 0}');
    expect(css).not.toMatch(/@keyframes sample-/);
    expect(css).not.toMatch(/\.sample-carousel[^{]*\{[^}]*animation:/);
  });

  it('turns transitions off under prefers-reduced-motion', () => {
    expect(css).toMatch(/@media \(prefers-reduced-motion:reduce\)\{[\s\S]*\.sample-carousel>\.mock-card[^{]*\{transition:none\}/);
  });

  it('hides the cards not on show from screen readers, not only from sight', () => {
    expect(component).not.toMatch(/class="mock-card"[^>]*aria-hidden/);
    expect(css).toMatch(/\.sample-carousel>\.mock-card\{[^}]*visibility:hidden/);
  });

  it('shows the chosen card when a radio is checked', () => {
    expect(css).toContain('.sample-carousel:has(#sample-slide-0:checked)>#car-slide-0');
    expect(css).toContain('.sample-carousel:has(#sample-slide-3:checked)>#car-slide-3');
  });

  it('gives dots and arrows a 44px tap target', () => {
    expect(css).toMatch(/\.carousel-dot\{width:44px;height:44px/);
    expect(css).toMatch(/\.carousel-arrow\{[^}]*width:44px;height:44px/);
  });
});
