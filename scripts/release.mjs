#!/usr/bin/env node
// One version for the whole product: the root package.json. CHANGELOG.md holds
// the notes, filed under the headings in KINDS.
//
//   pnpm release            work out the version from the Unreleased notes
//   pnpm release minor      or say it yourself (patch, minor, major)
//   pnpm release --dry-run  show what it would do and change nothing
//   pnpm release notes [v]  print one release's notes (the GitHub release)
//   pnpm release changes    every commit since the last release, for writing
//                           the Unreleased notes (/release-notes uses it)
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = new URL('../', import.meta.url);
const pkgPath = fileURLToPath(new URL('package.json', root));
const logPath = fileURLToPath(new URL('CHANGELOG.md', root));

// Note headings, and the version bump each one calls for. The app shows the
// same headings on the What's new page (apps/app/src/lib/changelog.ts).
export const KINDS = {
  Breaking: 'major', // something stops working the way it did
  New: 'minor', // something practices could not do before
  Improved: 'patch',
  Fixed: 'patch',
  Security: 'patch',
};
const RANK = { patch: 0, minor: 1, major: 2 };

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

/**
 * The "### Kind" groups of one release's notes. Every note must sit under a
 * known heading (plain text above the first one is a summary) with at least one entry, or the release is refused: the bump
 * and the What's new page both depend on it.
 */
export function groups(notes) {
  const found = {};
  let kind = null;
  for (const line of notes.split('\n')) {
    const h = /^###\s+(.+?)\s*$/.exec(line);
    if (h) {
      kind = h[1];
      if (!(kind in KINDS)) throw new Error(`Unknown heading "### ${kind}": use ${Object.keys(KINDS).join(', ')}`);
      found[kind] = found[kind] ?? [];
    } else if (line.trim()) {
      // Before the first heading, plain text is the release's summary; a bullet there is a misfiled note.
      if (!kind && /^\s*[-*+] /.test(line)) {
        throw new Error(`Note outside a "### ${Object.keys(KINDS).join('/')}" heading: "${line.trim()}"`);
      }
      if (kind) found[kind].push(line);
    }
  }
  for (const [k, lines] of Object.entries(found)) if (!lines.length) throw new Error(`"### ${k}" has no notes`);
  return found;
}

/** The bump the notes call for: the largest any of their headings needs. */
export function classify(notes) {
  const kinds = Object.keys(groups(notes));
  if (!kinds.length) throw new Error('Nothing under "## Unreleased" to release: write the notes first');
  return kinds.map((k) => KINDS[k]).reduce((a, b) => (RANK[b] > RANK[a] ? b : a));
}

export function cut(log, version, date) {
  const pending = section(log, 'Unreleased');
  if (pending === null) throw new Error('CHANGELOG.md has no "## Unreleased" section');
  classify(pending); // refuses empty or misfiled notes
  if (notesFor(log, version) !== null) throw new Error(`CHANGELOG.md already has ${version}`);
  return log.replace(/^## Unreleased[ \t]*\n/m, `## Unreleased\n\n## [${version}] - ${date}\n`);
}

/** What `pnpm release [part]` would do, without writing anything. */
export function plan(log, version, part) {
  const pending = section(log, 'Unreleased');
  if (pending === null) throw new Error('CHANGELOG.md has no "## Unreleased" section');
  const needed = classify(pending);
  if (part && RANK[part] < RANK[needed]) {
    throw new Error(`The notes need a ${needed} release (they include ${Object.keys(groups(pending)).join(', ')}), not ${part}`);
  }
  const chosen = part || needed;
  return { part: chosen, next: bump(version, chosen) };
}

const git = (...args) => execFileSync('git', args, { cwd: fileURLToPath(root), encoding: 'utf8' });

/**
 * The commits since the last released version's tag, oldest first, each with
 * its message and the files it touched. Merge commits are left out: their
 * content is in the commits they bring in.
 */
export function changesSince(tag) {
  try {
    git('fetch', '--tags', '--quiet');
  } catch {
    // offline: use the tags already here
  }
  try {
    git('rev-parse', '--verify', '--quiet', `${tag}^{commit}`);
  } catch {
    throw new Error(`No ${tag} tag yet: it is made when the release reaches main`);
  }
  const SEP = '\u001e';
  const out = git('log', '--reverse', '--no-merges', `--format=${SEP}%h %ad%n%B`, '--date=short', '--name-only', `${tag}..HEAD`);
  return out.split(SEP).map((c) => c.trim()).filter(Boolean);
}

function main(args) {
  const dry = args.includes('--dry-run');
  const [cmd, arg] = args.filter((a) => a !== '--dry-run');
  const pkg = JSON.parse(readFileSync(pkgPath, 'utf8'));
  const log = readFileSync(logPath, 'utf8');
  if (cmd === 'notes') {
    const notes = notesFor(log, arg || pkg.version);
    if (!notes) throw new Error(`CHANGELOG.md has no notes for ${arg || pkg.version}`);
    console.log(notes);
    return;
  }
  if (cmd === 'changes') {
    const commits = changesSince(`v${pkg.version}`);
    console.log(commits.length ? `${commits.length} commits since v${pkg.version}:\n\n${commits.join('\n\n---\n\n')}` : `Nothing since v${pkg.version}`);
    return;
  }
  const { part, next } = plan(log, pkg.version, cmd);
  if (dry) {
    console.log(`Would release ${next} (${part}) from ${pkg.version}`);
    return;
  }
  writeFileSync(logPath, cut(log, next, new Date().toISOString().slice(0, 10)));
  pkg.version = next;
  writeFileSync(pkgPath, `${JSON.stringify(pkg, null, 2)}\n`);
  console.log(`Released ${next} (${part}): commit package.json and CHANGELOG.md, then merge to main.`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    main(process.argv.slice(2));
  } catch (e) {
    console.error(e.message);
    process.exit(1);
  }
}
