#!/usr/bin/env node
// One version for the whole product: the root package.json. CHANGELOG.md holds
// the notes. `release <patch|minor|major>` cuts a release; `notes [version]`
// prints a release's notes for the GitHub release.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = new URL('../', import.meta.url);
const pkgPath = fileURLToPath(new URL('package.json', root));
const logPath = fileURLToPath(new URL('CHANGELOG.md', root));

export function bump(version, part) {
  const m = /^(\d+)\.(\d+)\.(\d+)$/.exec(version);
  if (!m) throw new Error(`Not a plain x.y.z version: ${version}`);
  const [maj, min, pat] = m.slice(1).map(Number);
  if (part === 'major') return `${maj + 1}.0.0`;
  if (part === 'minor') return `${maj}.${min + 1}.0`;
  if (part === 'patch') return `${maj}.${min}.${pat + 1}`;
  throw new Error(`Use patch, minor or major, not "${part}"`);
}

// The text under a "## <heading>" line, up to the next "## " line.
function section(log, heading) {
  const lines = log.split('\n');
  const start = lines.findIndex((l) => l.trim() === `## ${heading}` || l.startsWith(`## ${heading} `));
  if (start < 0) return null;
  const end = lines.findIndex((l, i) => i > start && l.startsWith('## '));
  return lines.slice(start + 1, end < 0 ? undefined : end).join('\n').trim();
}

export function notesFor(log, version) {
  return section(log, `[${version}]`);
}

export function cut(log, version, date) {
  const pending = section(log, 'Unreleased');
  if (pending === null) throw new Error('CHANGELOG.md has no "## Unreleased" section');
  if (!pending) throw new Error('Nothing under "## Unreleased" to release: write the notes first');
  if (notesFor(log, version) !== null) throw new Error(`CHANGELOG.md already has ${version}`);
  return log.replace(/^## Unreleased[ \t]*\n/m, `## Unreleased\n\n## [${version}] - ${date}\n`);
}

function main([cmd, arg]) {
  const pkg = JSON.parse(readFileSync(pkgPath, 'utf8'));
  const log = readFileSync(logPath, 'utf8');
  if (cmd === 'notes') {
    const notes = notesFor(log, arg || pkg.version);
    if (!notes) throw new Error(`CHANGELOG.md has no notes for ${arg || pkg.version}`);
    console.log(notes);
  } else {
    const next = bump(pkg.version, cmd);
    writeFileSync(logPath, cut(log, next, new Date().toISOString().slice(0, 10)));
    pkg.version = next;
    writeFileSync(pkgPath, `${JSON.stringify(pkg, null, 2)}\n`);
    console.log(`Released ${next}: commit package.json and CHANGELOG.md, then merge to main.`);
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    main(process.argv.slice(2));
  } catch (e) {
    console.error(e.message);
    process.exit(1);
  }
}
