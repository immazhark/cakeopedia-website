import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

// define:vars makes Astro emit an unhashed inline script; the meta CSP blocks it (found on gallery pages).
const walk = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(d, e.name)) : e.name.endsWith('.astro') ? [join(d, e.name)] : []));
test('no .astro file uses define:vars', () => {
  assert.deepEqual(walk('src').filter((f) => /define:vars/.test(readFileSync(f, 'utf8'))), []);
});
