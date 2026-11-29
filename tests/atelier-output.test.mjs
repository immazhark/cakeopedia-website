import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
const dist = new URL('../dist/', import.meta.url);
const files = (d) => readdirSync(new URL(d, dist), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(`${d}${e.name}/`) : [`${d}${e.name}`]));

test('held media is not shipped: no minis photo/clip, no tiered red-floral photo (flags) anywhere in the build', () => {
  const all = files('');
  for (const f of all) assert.doesNotMatch(f, /(^|\/)(minis|wedding)[^/]*\.(webp|jpg|mp4)$/i, `${f} is held`);
  assert.ok(!existsSync(new URL('atelier/video/minis-loop.mp4', dist)));
  const html = all.filter((f) => f.endsWith('.html')).map((f) => readFileSync(new URL(f, dist), 'utf8')).join('\n');
  assert.doesNotMatch(html, /minis-loop|minis-poster|wedding\.webp|tiered-red|mini-cakes"/);
});

test('every Atelier page has one h1, a skip link, a labelled primary nav and no inline prototype copy', () => {
  for (const p of ['index', 'collections/index', 'studio/index', 'how-it-works/index', 'saved/index', 'enquiry/index', 'enquiry-received/index']) {
    const html = readFileSync(new URL(`${p}.html`, dist), 'utf8');
    assert.equal((html.match(/<h1[ >]/g) ?? []).length, 1, `${p}: one h1`);
    assert.match(html, /class="c-skip" href="#main"/);
    assert.match(html, /aria-label="Primary"/);
    assert.doesNotMatch(html, /Design prototype|Round 6 prototype|Nothing you enter is sent/);
  }
});

test('home keeps the hero photo, Pinyon accent only on "for you." and a muted, non-autoplay studio loop', () => {
  const html = readFileSync(new URL('index.html', dist), 'utf8');
  assert.match(html, /<span class="c-script">for you\.<\/span>/);
  assert.equal((html.match(/c-script/g) ?? []).length, 1);
  assert.match(html, /<video[^>]*\bmuted\b[^>]*\bloop\b/);
  assert.doesNotMatch(html, /<video[^>]*\bautoplay\b/);
});
