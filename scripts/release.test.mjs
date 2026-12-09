import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bump, cut, notesFor } from './release.mjs';

const log = '# Changelog\n\n## Unreleased\n\n- New thing\n\n## [1.0.0] - 2026-12-09\n\n- First\n';

test('bump', () => {
  assert.equal(bump('1.2.3', 'patch'), '1.2.4');
  assert.equal(bump('1.2.3', 'minor'), '1.3.0');
  assert.equal(bump('1.2.3', 'major'), '2.0.0');
  assert.throws(() => bump('1.2.3', 'huge'));
});

test('cut moves Unreleased notes under the new version', () => {
  const out = cut(log, '1.1.0', '2026-12-10');
  assert.equal(notesFor(out, '1.1.0'), '- New thing');
  assert.equal(notesFor(out, '1.0.0'), '- First');
  assert.match(out, /## Unreleased\n\n## \[1\.1\.0\] - 2026-12-10\n/);
});

test('cut refuses an empty Unreleased section or a repeated version', () => {
  const empty = cut(log, '1.1.0', '2026-12-10');
  assert.throws(() => cut(empty, '1.2.0', '2026-12-11'), /Nothing under/);
  assert.throws(() => cut(log, '1.0.0', '2026-12-10'), /already has/);
});

test('the repo changelog has notes for the current version', async () => {
  const { readFileSync } = await import('node:fs');
  const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  const real = readFileSync(new URL('../CHANGELOG.md', import.meta.url), 'utf8');
  assert.ok(notesFor(real, pkg.version), `no notes for ${pkg.version}`);
});
