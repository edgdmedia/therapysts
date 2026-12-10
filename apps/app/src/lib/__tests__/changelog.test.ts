import { describe, expect, it } from 'vitest';
import { RELEASES, compareVersions, parseChangelog } from '../changelog';
import rootPackage from '../../../../../package.json';

const SAMPLE = `# Changelog

Intro text.

## How to add notes and release

- \`### New\`: not a release

## Unreleased

### New

- Not out yet

## [1.1.0] - 2026-12-20

A summary line.

### Fixed

- A fix

### New

- **Bold** thing
  over two lines

### Misc

- dropped: not a known heading

## [1.0.0] - 2026-12-09

### Security

- Safer
`;

describe('parseChangelog', () => {
  it('reads each numbered release, newest first, skipping the guide and Unreleased', () => {
    const releases = parseChangelog(SAMPLE);
    expect(releases.map((r) => r.version)).toEqual(['1.1.0', '1.0.0']);
    expect(releases[0]).toEqual({
      version: '1.1.0',
      date: '2026-12-20',
      summary: 'A summary line.',
      groups: [
        { kind: 'New', notes: '- **Bold** thing\n  over two lines' },
        { kind: 'Fixed', notes: '- A fix' },
      ],
    });
    expect(releases[1].groups).toEqual([{ kind: 'Security', notes: '- Safer' }]);
  });

  it("the real changelog has the product's version, and every release has notes", () => {
    // The product version, not __APP_VERSION__: tests pin that to 1.0.0 (vitest.config.ts).
    expect(RELEASES[0].version).toBe(rootPackage.version);
    for (const r of RELEASES) expect(r.groups.length).toBeGreaterThan(0);
  });
});

describe('compareVersions', () => {
  it('orders by number, not text', () => {
    expect(compareVersions('1.10.0', '1.9.0')).toBeGreaterThan(0);
    expect(compareVersions('1.0.0', '1.0.0')).toBe(0);
    expect(compareVersions('0.9.9', '1.0.0')).toBeLessThan(0);
  });

  it('treats a missing or odd version as older than any release', () => {
    expect(compareVersions(null, '1.0.0')).toBeLessThan(0);
    expect(compareVersions('unknown', '0.0.1')).toBeLessThan(0);
  });
});
