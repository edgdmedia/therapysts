import { existsSync, readFileSync } from 'fs';
import { dirname, join } from 'path';

/**
 * The product version: the repo root's package.json, which the release script
 * bumps (scripts/release.mjs). The server runs from a full checkout, so it is
 * found by walking up from here, whether running from src or dist.
 */
function readVersion(): string {
  for (let dir = __dirname; dir !== dirname(dir); dir = dirname(dir)) {
    const file = join(dir, 'package.json');
    if (!existsSync(file)) continue;
    const pkg = JSON.parse(readFileSync(file, 'utf8'));
    if (pkg.name === 'therapysts') return pkg.version;
  }
  return 'unknown';
}

export const APP_VERSION = readVersion();
