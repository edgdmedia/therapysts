import { expect, it } from 'vitest';
import { readFileSync } from 'fs';
import { join } from 'path';
import { APP_VERSION } from './version';

it('reports the root package.json version', () => {
  const root = JSON.parse(readFileSync(join(__dirname, '../../../../package.json'), 'utf8'));
  expect(APP_VERSION).toBe(root.version);
});
