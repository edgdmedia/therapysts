// The What's new page reads CHANGELOG.md at build time, so the notes always
// match the version that is running.
import raw from '../../../../CHANGELOG.md?raw';

export { compareVersions } from './version';

/** Note headings, in the order the page shows them. Same set as scripts/release.mjs KINDS. */
export const KINDS = ['Breaking', 'New', 'Improved', 'Fixed', 'Security'] as const;
export type Kind = (typeof KINDS)[number];

export interface Release {
  version: string;
  /** YYYY-MM-DD */
  date: string;
  /** Plain text above the first heading, if any. */
  summary: string;
  /** Markdown bullet list for each heading the release uses, in KINDS order. */
  groups: { kind: Kind; notes: string }[];
}

export function parseChangelog(text: string): Release[] {
  const releases: Release[] = [];
  // Each "## [x.y.z] - date" block, up to the next "## " heading.
  for (const block of text.split(/^(?=## )/m)) {
    const head = /^## \[(\d+\.\d+\.\d+)\] - (\d{4}-\d{2}-\d{2})[ \t]*\n/.exec(block);
    if (!head) continue;
    const body = block.slice(head[0].length);
    const [summary, ...parts] = body.split(/^### +/m);
    const groups = parts
      .map((part) => {
        const nl = part.indexOf('\n');
        const kind = (nl < 0 ? part : part.slice(0, nl)).trim() as Kind;
        return { kind, notes: nl < 0 ? '' : part.slice(nl + 1).trim() };
      })
      .filter((g) => KINDS.includes(g.kind) && g.notes)
      .sort((a, b) => KINDS.indexOf(a.kind) - KINDS.indexOf(b.kind));
    releases.push({ version: head[1], date: head[2], summary: summary.trim(), groups });
  }
  return releases;
}

export const RELEASES = parseChangelog(raw);
