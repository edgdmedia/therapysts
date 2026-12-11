// The What's new page reads CHANGELOG.md at build time, so the notes always
// match the version that is running. The parsing lives in @therapysts/shared;
// the `?raw` import is the part only a bundler can do.
import raw from '../../../../CHANGELOG.md?raw';
import { parseChangelog } from '@therapysts/shared';

export const RELEASES = parseChangelog(raw);