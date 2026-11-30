// @vitest-environment node
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

// Page tests mock the API client, so a call the server has no route for
// passes them all. Onboarding's PATCH /v1/consult/therapist/profile (the
// server takes POST) shipped that way and stopped every new practice at step 3.
const apps = resolve(__dirname, '../../..');
const files = (dir: string, out: string[] = []): string[] => {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (/node_modules|__tests__|\.(spec|test)\.tsx?$/.test(p)) continue;
    if (statSync(p).isDirectory()) files(p, out);
    else if (/\.tsx?$/.test(name)) out.push(p);
  }
  return out;
};

const routes: Array<{ method: string; path: RegExp; sample: string }> = [];
for (const f of files(join(apps, 'api/src'))) {
  const src = readFileSync(f, 'utf8');
  const base = src.match(/@Controller\(\s*['"`]([^'"`]*)['"`]/)?.[1];
  if (base === undefined) continue;
  for (const m of src.matchAll(/@(Get|Post|Patch|Put|Delete)\(\s*(?:['"`]([^'"`]*)['"`])?\s*\)/g)) {
    const full = `/${base}/${m[2] ?? ''}`.replace(/\/+/g, '/').replace(/(.)\/$/, '$1');
    routes.push({ method: m[1].toUpperCase(), path: new RegExp(`^${full.replace(/:[^/]+/g, '[^/]+')}$`), sample: full });
  }
}

describe('every API call the app makes has a server route', () => {
  it('matches method and path', () => {
    const missing: string[] = [];
    for (const f of files(join(apps, 'app/src'))) {
      const src = readFileSync(f, 'utf8');
      // Literal first argument: '...' / "..." or a template literal without nested backticks.
      for (const m of src.matchAll(/\bapi\.(get|post|patch|put|delete)(?:<[^>(]*>)?\(\s*(?:'([^']*)'|"([^"]*)"|`((?:[^`$]|\$\{(?:[^{}]|\{[^{}]*\})*\})*)`)/g)) {
        const raw = m[2] ?? m[3] ?? m[4] ?? '';
        if (!raw.startsWith('/v1/')) continue;
        // A template part stands for one segment, which may be a route's literal
        // (`${on ? 'disable' : 'enable'}`) or a route's :param.
        // Templates out first: a ternary's "?" is not a query string.
        const path = raw.replace(/\$\{(?:[^{}]|\{[^{}]*\})*\}/g, '\0').split('?')[0].replace(/(.)\/$/, '$1');
        const asValue = path.replace(/\0/g, 'X');
        const asPattern = new RegExp(`^${path.split('\0').map((s) => s.replace(/[.*+?^$()|[\]\\]/g, '\\$&')).join('[^/]+')}$`);
        const found = routes.some((r) => r.method === m[1].toUpperCase() && (r.path.test(asValue) || asPattern.test(r.sample)));
        if (!found) missing.push(`${m[1].toUpperCase()} ${raw} (${f.replace(apps, '')})`);
      }
    }
    expect(routes.length).toBeGreaterThan(100);
    expect(missing).toEqual([]);
  });
});
