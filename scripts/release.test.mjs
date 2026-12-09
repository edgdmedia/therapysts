import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { KINDS, bump, changesSince, classify, cut, groups, notesFor, plan } from './release.mjs';

const log = (pending) => `# Changelog\n\n## Unreleased\n\n${pending}\n\n## [1.0.0] - 2026-12-09\n\n### New\n\n- First\n`;

test('bump', () => {
  assert.equal(bump('1.2.3', 'patch'), '1.2.4');
  assert.equal(bump('1.2.3', 'minor'), '1.3.0');
  assert.equal(bump('1.2.3', 'major'), '2.0.0');
  assert.throws(() => bump('1.2.3', 'huge'));
});

test('classify picks the largest bump the headings call for', () => {
  assert.equal(classify('### Fixed\n\n- A fix'), 'patch');
  assert.equal(classify('### Improved\n\n- Faster\n\n### Security\n\n- Safer'), 'patch');
  assert.equal(classify('### Fixed\n\n- A fix\n\n### New\n\n- A thing'), 'minor');
  assert.equal(classify('### New\n\n- A thing\n\n### Breaking\n\n- Old links stop working'), 'major');
});

test('classify refuses notes it cannot file', () => {
  assert.throws(() => classify(''), /Nothing under/);
  assert.throws(() => classify('- loose note'), /outside a/);
  assert.throws(() => classify('A summary only.'), /Nothing under/);
  assert.equal(classify('A summary.\n\n### Fixed\n\n- A fix'), 'patch');
  assert.throws(() => classify('### Misc\n\n- note'), /Unknown heading/);
  assert.throws(() => classify('### Fixed\n\n### New\n\n- thing'), /"### Fixed" has no notes/);
});

test('plan works the version out, and refuses a smaller bump than the notes need', () => {
  const l = log('### New\n\n- A thing');
  assert.deepEqual(plan(l, '1.0.0'), { part: 'minor', next: '1.1.0' });
  assert.deepEqual(plan(l, '1.0.0', 'major'), { part: 'major', next: '2.0.0' });
  assert.throws(() => plan(l, '1.0.0', 'patch'), /need a minor release/);
});

test('cut moves Unreleased notes under the new version', () => {
  const out = cut(log('### Fixed\n\n- New thing'), '1.0.1', '2026-12-10');
  assert.equal(notesFor(out, '1.0.1'), '### Fixed\n\n- New thing');
  assert.equal(notesFor(out, '1.0.0'), '### New\n\n- First');
  assert.match(out, /## Unreleased\n\n## \[1\.0\.1\] - 2026-12-10\n/);
  assert.throws(() => cut(out, '1.0.2', '2026-12-11'), /Nothing under/);
  assert.throws(() => cut(log('### Fixed\n\n- x'), '1.0.0', '2026-12-10'), /already has/);
});

test('the repo changelog: notes for the current version, every release filed under known headings', () => {
  const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  const real = readFileSync(new URL('../CHANGELOG.md', import.meta.url), 'utf8');
  assert.ok(notesFor(real, pkg.version), `no notes for ${pkg.version}`);
  const versions = [...real.matchAll(/^## \[(\d+\.\d+\.\d+)\]/gm)].map((m) => m[1]);
  for (const v of versions) assert.ok(Object.keys(groups(notesFor(real, v))).length, `${v} has no notes`);
  const pending = real.split(/^## /m).find((s) => s.startsWith('Unreleased'));
  groups(pending.replace(/^Unreleased.*\n/, '')); // throws on a misfiled note
  assert.deepEqual(Object.keys(KINDS), ['Breaking', 'New', 'Improved', 'Fixed', 'Security']);
});

test('changesSince lists commits after a tag, and names a missing tag', () => {
  assert.deepEqual(changesSince('HEAD'), []);
  assert.throws(() => changesSince('v999.0.0'), /No v999\.0\.0 tag yet/);
});
