import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
const dist = new URL('../dist/', import.meta.url);
const read = (p) => readFileSync(new URL(p, dist), 'utf8');

test('all owner-cleared media is shipped and listed: seven designs, two studio clips, the logo', () => {
  for (const f of ['blush-gold', 'blush-roses', 'wedding', 'red-roses', 'pink-roses', 'fruit', 'minis', 'cut-blush']) assert.ok(existsSync(new URL(`atelier/img/${f}.webp`, dist)), f);
  for (const f of ['minis-loop.mp4', 'minis-poster.jpg', 'heorshe-loop.mp4', 'heorshe-poster.jpg']) assert.ok(existsSync(new URL(`atelier/video/${f}`, dist)), f);
  assert.equal((read('collections/index.html').match(/data-open=/g) ?? []).length, 7);
  assert.match(read('index.html'), /brand\/badge-320\.webp/);
});

test('every Atelier page has one h1, a skip link, a labelled primary nav and no inline prototype copy', () => {
  for (const p of ['index', 'collections/index', 'studio/index', 'how-it-works/index', 'saved/index', 'enquiry/index', 'enquiry-received/index']) {
    const html = read(`${p}.html`);
    assert.equal((html.match(/<h1[ >]/g) ?? []).length, 1, `${p}: one h1`);
    assert.match(html, /class="c-skip" href="#main"/);
    assert.match(html, /aria-label="Primary"/);
    assert.doesNotMatch(html, /Design prototype|Round 6 prototype|Nothing you enter is sent/);
  }
});

test('home keeps the Pinyon accent only on "for you.", a muted non-autoplay studio loop and only the owner-approved ingredient wording', () => {
  const html = read('index.html');
  assert.match(html, /<span class="c-script">for you\.<\/span>/);
  assert.equal((html.match(/c-script/g) ?? []).length, 1);
  assert.match(html, /<video[^>]*\bmuted\b[^>]*\bloop\b/);
  assert.doesNotMatch(html, /<video[^>]*\bautoplay\b/);
  assert.match(html, /Made with kosher-certified ingredients\./);
  assert.doesNotMatch(html, /certified (kitchen|bakery)|allergy-safe|gluten-free|vegan|preservative-free/i);
});

test('no internal placeholder is published, and the restored arrangements appear on how-it-works and the confirmation', () => {
  for (const p of ['index', 'how-it-works/index', 'enquiry-received/index', 'faq/index', 'collections/index']) assert.doesNotMatch(read(`${p}.html`), /To confirm with the owner|to confirm with the owner/i, p);
  const how = read('how-it-works/index.html');
  assert.match(how, /same or next weekday/);
  assert.match(how, /weekends, generally between 10 AM and 5 PM/);
  assert.match(how, /extra charge/);
  assert.match(read('enquiry-received/index.html'), /same or next weekday/);
});
