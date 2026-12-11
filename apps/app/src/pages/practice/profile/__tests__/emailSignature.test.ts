import { describe, expect, it } from 'vitest';
import { emailSignature } from '../emailSignature';

const base = {
  name: 'Ada Obi',
  kindLabel: 'Counsellor',
  url: 'https://therapysts.com/ada-obi',
  photoUrl: null,
  brandColor: null,
};

describe('emailSignature', () => {
  describe('classic', () => {
    it('escapes every value', () => {
      const html = emailSignature('classic', {
        name: '<script>alert(1)</script> & "Co"',
        kindLabel: "Owner's <b>",
        url: 'https://therapysts.com/a?b=1&c=2',
      });
      expect(html).not.toContain('<script>');
      expect(html).not.toContain('<b>');
      expect(html).toContain('&lt;script&gt;');
      expect(html).toContain('&amp;');
      expect(html).toContain('&quot;');
      expect(html).toContain('&#39;');
    });

    it('links only https urls', () => {
      expect(emailSignature('classic', base)).toContain('href="https://therapysts.com/ada-obi"');
      const javascript = emailSignature('classic', { ...base, url: 'javascript:alert(1)' });
      expect(javascript).not.toContain('href=');
      const http = emailSignature('classic', { ...base, url: 'http://therapysts.com/ada-obi' });
      expect(http).not.toContain('href=');
    });

    it('uses inline styles only', () => {
      const html = emailSignature('classic', base);
      expect(html).not.toContain('<style');
      expect(html).toMatch(/style="/);
    });

    it('includes a photo cell when photoUrl is a valid https URL', () => {
      const html = emailSignature('classic', {
        ...base,
        photoUrl: 'https://media.therapysts.com/photos/abc123.jpg',
      });
      expect(html).toContain('<img');
      expect(html).toContain('src="https://media.therapysts.com/photos/abc123.jpg"');
    });

    it('includes credentials, specialties and the public contact email, escaped', () => {
      const html = emailSignature('classic', {
        ...base,
        credentialsText: 'MSc <Psychology>',
        specialties: ['Anxiety', 'Anxiety', ' Trauma '],
        contactEmail: 'ada@example.com',
      });
      expect(html).toContain('MSc &lt;Psychology&gt;');
      expect(html).toContain('Specialties: Anxiety, Trauma');
      expect(html).toContain('Email: ada@example.com');
    });

    it('skips the photo cell when photoUrl is null or invalid', () => {
      const noPhoto = emailSignature('classic', base);
      expect(noPhoto).not.toContain('<img');
      const badUrl = emailSignature('classic', { ...base, photoUrl: 'not-a-url' });
      expect(badUrl).not.toContain('<img');
    });
  });

  describe('compact', () => {
    it('escapes every value', () => {
      const html = emailSignature('compact', {
        name: '<i>x</i>',
        kindLabel: '"Counsel"',
        url: 'https://example.com/?a=1&b=2',
      });
      expect(html).not.toContain('<i>');
      expect(html).toContain('&lt;i&gt;');
      expect(html).toContain('&quot;'); // the " is safely escaped
      expect(html).toContain('&amp;'); // the & in the url is escaped
    });

    it('links only https urls', () => {
      expect(emailSignature('compact', base)).toContain('href="https://therapysts.com/ada-obi"');
      const javascript = emailSignature('compact', { ...base, url: 'javascript:void(0)' });
      expect(javascript).not.toContain('href=');
    });

    it('uses inline styles only', () => {
      const html = emailSignature('compact', base);
      expect(html).not.toContain('<style');
      expect(html).toMatch(/style="/);
    });

    it('includes credentials, specialties and the public contact email', () => {
      const html = emailSignature('compact', {
        ...base,
        credentialsText: 'MBBS',
        specialties: ['Grief'],
        contactEmail: 'ada@example.com',
      });
      expect(html).toContain('MBBS');
      expect(html).toContain('Specialties: Grief');
      expect(html).toContain('Email: ada@example.com');
    });

    it('does not include a photo cell', () => {
      const html = emailSignature('compact', {
        ...base,
        photoUrl: 'https://media.therapysts.com/photos/abc123.jpg',
      });
      expect(html).not.toContain('<img');
    });
  });

  describe('brand-bar', () => {
    it('escapes every value', () => {
      const html = emailSignature('brand-bar', {
        name: '<b>Bold</b>',
        kindLabel: "Therapist's title & more",
        url: 'https://therapysts.com/ada-obi',
        brandColor: '#CC0000',
      });
      expect(html).not.toContain('<b>');
      expect(html).toContain('&lt;b&gt;');
      expect(html).toContain('&amp;');
    });

    it('links only https urls', () => {
      const html = emailSignature('brand-bar', base);
      expect(html).toContain('href="https://therapysts.com/ada-obi"');
      const http = emailSignature('brand-bar', { ...base, url: 'http://bad.com' });
      expect(http).not.toContain('href=');
    });

    it('uses inline styles only', () => {
      const html = emailSignature('brand-bar', base);
      expect(html).not.toContain('<style');
      expect(html).toMatch(/style="/);
    });

    it('uses the provided brand color', () => {
      const html = emailSignature('brand-bar', { ...base, brandColor: '#CC0000' });
      expect(html).toContain('background:#CC0000');
    });

    it('falls back to Therapysts navy for an invalid brand color', () => {
      const html = emailSignature('brand-bar', { ...base, brandColor: 'not-a-color' });
      expect(html).toContain('background:#0F3A53');
    });

    it('includes a photo cell when photoUrl is a valid https URL', () => {
      const html = emailSignature('brand-bar', {
        ...base,
        photoUrl: 'https://media.therapysts.com/photos/abc123.jpg',
        brandColor: '#0F3A53',
      });
      expect(html).toContain('<img');
      expect(html).toContain('src="https://media.therapysts.com/photos/abc123.jpg"');
    });

    it('skips the photo cell when photoUrl is missing', () => {
      const html = emailSignature('brand-bar', { ...base });
      expect(html).not.toContain('<img');
    });
  });

  describe('cross-template', () => {
    it('uses inline styles only, because email clients drop a style block', () => {
      expect(emailSignature('classic', base)).not.toContain('<style');
      expect(emailSignature('compact', base)).not.toContain('<style');
      expect(emailSignature('brand-bar', base)).not.toContain('<style');
    });

    it('escapes XSS attempts across all templates', () => {
      const xss = { name: '<img src=x onerror=alert(1)>', kindLabel: '<script>', url: 'javascript:alert(1)' };
      // XSS tags are always escaped, never rendered
      expect(emailSignature('classic', xss)).not.toContain('<img');
      expect(emailSignature('compact', xss)).not.toContain('<script');
      expect(emailSignature('brand-bar', xss)).not.toContain('<img');
      // A javascript: url is never turned into an href
      for (const t of ['classic', 'compact', 'brand-bar'] as const) {
        const html = emailSignature(t, xss);
        expect(html).not.toMatch(/href="javascript/i);
      }
    });
  });
});
