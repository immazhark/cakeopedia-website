// Real-browser checks for the Couture Atelier implementation (Edge emulation, synthetic data, local Worker; not a physical device).
// Needs `npm run dev` and `npm run dev:api` running. Usage: node scripts/atelier-check.mjs  -> non-zero exit on any failure.
import { createRequire } from 'node:module';
import { chromium } from 'playwright-core';
const axePath = createRequire(import.meta.url).resolve('axe-core/axe.min.js');
const BASE = process.env.BASE ?? 'http://127.0.0.1:4321';
const fails = [];
const check = (ok, msg) => { console.log(`${ok ? 'PASS' : 'FAIL'} ${msg}`); if (!ok) fails.push(msg); };
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL ?? 'msedge' });
const ctxFor = (w, h, extra = {}) => browser.newContext({ viewport: { width: w, height: h }, isMobile: w < 800, hasTouch: w < 800, ...extra });

// R1: headline and primary CTA fully above the tab bar
for (const [w, h] of [[320, 640], [320, 568], [390, 844]]) {
  const c = await ctxFor(w, h), p = await c.newPage(); await p.goto(BASE + '/'); await p.waitForTimeout(1500);
  const r = await p.evaluate(() => ({ cta: document.querySelector('.c-hero .c-gold').getBoundingClientRect().bottom, h1: document.querySelector('.c-hero h1').getBoundingClientRect().top, tab: document.querySelector('.c-tabbar').getBoundingClientRect().top }));
  check(r.cta <= r.tab && r.h1 >= 0, `R1 ${w}x${h}: CTA bottom ${Math.round(r.cta)} <= tab bar top ${Math.round(r.tab)}`);
  await c.close();
}

// M1/M2: a genuinely broken photo shows the fallback tile without layout shift
{
  const c = await ctxFor(390, 844), p = await c.newPage();
  await p.route('**/media/img/blush-rose-marble-*', (r) => r.abort());
  await p.goto(BASE + '/collections/floral/'); await p.waitForTimeout(1200);
  const box = p.locator('[data-open="blush-rose-marble"]');
  await box.scrollIntoViewIfNeeded(); await p.waitForTimeout(800);
  const before = await box.boundingBox();
  check(await box.evaluate((e) => e.classList.contains('c-fail')), 'M1 failed image gets the fallback tile');
  const after = await box.boundingBox(); check(before.height === after.height && Math.abs(after.height / after.width - 1.25) < 0.02, 'M2 fallback keeps the 4:5 box (no layout shift)');
  await c.close();
}

// Galleries are photographs only; every tile has the same 4:5 proportion; the last row is centred, never lopsided
for (const [w, h] of [[320, 640], [390, 844], [768, 1024], [1440, 900], [2560, 1300]]) {
  const c = await ctxFor(w, h), p = await c.newPage(); await p.goto(BASE + '/collections/floral/'); await p.waitForTimeout(900);
  const r = await p.evaluate(() => {
    const tiles = [...document.querySelectorAll('.gal-open')].map((e) => e.getBoundingClientRect());
    const picks = [...document.querySelectorAll('.gal-pick')].map((e) => e.getBoundingClientRect());
    const gal = document.querySelector('.gal').getBoundingClientRect(), last = tiles.at(-1), cols = new Set(tiles.map((t) => Math.round(t.left))).size;
    const lastRow = tiles.filter((t) => Math.abs(t.top - last.top) < 2), left = lastRow[0].left - gal.left, right = gal.right - lastRow.at(-1).right;
    return { n: tiles.length, ratios: tiles.map((t) => +(t.height / t.width).toFixed(2)), cols, hscroll: document.documentElement.scrollWidth - innerWidth, smallPick: picks.filter((t) => t.height < 44).length, balanced: Math.abs(left - right) <= 2, labels: document.querySelectorAll('.gal h2,.gal h3,.gal figcaption,.gal .meta').length };
  });
  check(r.n === 16 && r.ratios.every((x) => x === 1.25), `gallery ${w}px: ${r.n} tiles, all 4:5`);
  check(r.cols === (w < 768 ? 2 : w < 1100 ? 3 : 4), `gallery ${w}px: ${r.cols} columns`);
  check(r.hscroll <= 0 && r.smallPick === 0 && r.balanced && r.labels === 0, `gallery ${w}px: no overflow, 44px+ toggles, balanced last row, no names or labels`);
  await c.close();
}

// Viewer: own history entry, Esc, arrows, focus return, image-only
{
  const c = await ctxFor(1440, 900), p = await c.newPage(); await p.goto(BASE + '/collections/floral/'); await p.waitForTimeout(800);
  const opener = p.locator('[data-open="blush-rose-marble"]'); await opener.focus(); await p.keyboard.press('Enter'); await p.waitForTimeout(500);
  check(await p.evaluate(() => document.getElementById('viewer').open && location.hash === '#photo-blush-rose-marble'), 'viewer opens with #photo-<id> history entry');
  check(await p.evaluate(() => document.querySelectorAll('#viewer h1,#viewer h2,#viewer h3,#viewer a[href]').length === 0), 'viewer has no titles or detail links');
  const geo = await p.evaluate(() => { const r = document.querySelector('.c-viewer .c-panel').getBoundingClientRect(); return [r.width, r.height, innerWidth, innerHeight]; });
  check(geo[0] > 600 && geo[1] > geo[3] * 0.8, 'viewer panel is laid out ' + geo.map(Math.round));
  check(await p.evaluate(() => { const e = document.getElementById('viewer-count'); return e.textContent === '2 of 16' && getComputedStyle(e).color === 'rgb(255, 249, 240)'; }), 'pager count is readable');
  await p.keyboard.press('ArrowRight'); check((await p.textContent('#viewer-count')) === '3 of 16', 'arrow key pages the viewer');
  await p.goBack(); await p.waitForTimeout(600);
  check(await p.evaluate(() => !document.getElementById('viewer').open), 'browser Back closes the viewer first');
  check(await p.evaluate(() => document.activeElement?.dataset.open === 'blush-rose-marble'), 'focus returns to the opener');
  await c.close();
}

// "Use as inspiration": select, deselect, persist, three-photo cap, reach the enquiry form and the moodboard
{
  const c = await ctxFor(390, 844), p = await c.newPage(); await p.goto(BASE + '/collections/floral/'); await p.waitForTimeout(800);
  const pick = (id) => p.locator(`[data-pick="${id}"]`);
  await pick('crimson-cascade').click(); await pick('pink-rose-crown').click(); await pick('crimson-cascade').click(); await pick('crimson-cascade').click();
  check(await p.evaluate(() => localStorage.getItem('cka-saved') === '["pink-rose-crown","crimson-cascade"]'), 'selection toggles on and off and persists');
  check((await pick('pink-rose-crown').getAttribute('aria-pressed')) === 'true', 'selected state is exposed');
  await pick('blush-rose-marble').click(); await pick('white-feather-bloom').click(); await p.waitForTimeout(300);
  check(await p.evaluate(() => JSON.parse(localStorage.getItem('cka-saved')).length === 3), 'the fourth photograph is refused (limit three)');
  check(/up to 3 inspiration photographs/.test(await p.locator('#toast').textContent()), 'the refusal is explained');
  await p.reload(); await p.waitForTimeout(500);
  check((await p.locator('[data-selbar-text]').first().textContent()) === '3 of 3 chosen as inspiration', 'selection summary survives a reload');
  await p.goto(BASE + '/enquiry/'); await p.waitForTimeout(900);
  check(await p.locator('#photos .c-site img').count() === 3 && !(await p.locator('#photo-add').isVisible()), 'three selected photos appear as thumbnails and the upload tile is withdrawn');
  check((await p.locator('#ph-count').textContent()) === '3 of 3 chosen', 'combined count is shown');
  await p.locator('[data-rm-site]').first().click(); await p.waitForTimeout(300);
  check(await p.locator('#photos .c-site').count() === 2 && await p.locator('#photo-add').isVisible() && (await p.locator('#ph-count').textContent()) === '2 of 3 chosen', 'removing a selection frees a slot');
  await p.goto(BASE + '/saved/'); await p.waitForTimeout(500);
  check(await p.locator('#saved-gal .gal-item:not([hidden])').count() === 2, 'the moodboard lists exactly the chosen photographs');
  await c.close();
}

// Specialty flavours and pickup information on the form
{
  const c = await ctxFor(390, 844), p = await c.newPage(); await p.goto(BASE + '/enquiry/'); await p.waitForTimeout(900);
  const groups = await p.evaluate(() => [...document.querySelectorAll('#f-flavour optgroup')].map((g) => [g.label, [...g.querySelectorAll('option')].map((o) => o.textContent)]));
  check(groups.length === 2 && groups[0][0] === 'Regular Flavours' && groups[1][0] === 'Specialty Flavours — Additional $15' && groups[1][1].length === 2 && groups[1][1].every((n) => /^(Rasmalai|Lemon Blueberry)( Cake)? \(\+\$15\)$/.test(n)) && !groups[0][1].some((n) => /Rasmalai|Lemon Blueberry/.test(n)), 'flavours are grouped, specialty shows +$15, none duplicated');
  check((await p.locator('#flav-h').textContent()).includes('Specialty flavours are available for an additional $15 on the applicable cake price.'), 'surcharge is explained before submission');
  const pk = await p.locator('.c-pickup').textContent();
  check(/Tech Ridge area/.test(pk) && /11 AM–4 PM/.test(pk) && /30-minute pickup window/.test(pk) && /running late/.test(pk), 'pickup information is shown on the form');
  check(await p.locator('.c-pickup svg').count() === 3, 'pickup uses the location, clock and calendar icons');
  await c.close();
}

// Retired individual cake URLs never render a product page
{
  const c = await ctxFor(390, 844), p = await c.newPage(); const r = await p.goto(BASE + '/creations/blush-rose-marble/');
  check(r.status() === 404 || !(await p.locator('article.detail').count()), 'no individual cake page exists');
  await c.close();
}

// Enquiry form: blank submit shows every error, a full submit through the real Worker reaches the confirmation (no cake selection)
{
  const c = await ctxFor(1440, 900), p = await c.newPage(); let sent = null; p.on('request', (r) => { if (r.method() === 'POST' && r.url().endsWith('/api/enquiries')) sent = r.postDataJSON(); });
  await p.goto(BASE + '/enquiry/'); await p.evaluate(() => localStorage.setItem('cka-saved', '["crimson-cascade","pink-rose-crown"]')); await p.reload(); await p.waitForTimeout(800);
  check(await p.locator('[data-pick],[data-other],[data-occ],#creation-chip,#sum-side').count() === 0, 'no cake picker, occasion chips or step summary on the form');
  await p.click('#btn-next');
  for (const k of ['date', 'servings', 'flavour', 'theme', 'name', 'contact', 'ack']) check(await p.locator(`[data-err="${k}"] .c-err`).count() === 1, `blank submit flags ${k}`);
  check(await p.evaluate(() => document.activeElement.id === 'f-date'), 'focus moves to the first invalid field');
  await p.fill('#f-date', '2099-01-15'); await p.selectOption('#f-size', { index: 1 }); await p.selectOption('#f-serv', '25'); await p.selectOption('#f-flavour', 'Not sure yet'); await p.fill('#f-theme', 'Synthetic pink floral');
  await p.fill('#f-notes', 'Gold accents please'); await p.fill('#f-name', 'Synthetic Tester'); await p.fill('#f-contact', 'synthetic@example.com'); await p.check('#f-ack');
  await p.waitForFunction(() => document.querySelector('#bot-w iframe'), null, { timeout: 15000 }).catch(() => {});
  await p.waitForTimeout(3500);
  await p.click('#btn-next');
  const ok = await p.waitForURL(/enquiry-received\/\?ref=CK-/, { timeout: 15000 }).then(() => true, () => false);
  check(ok, 'real submission through the local Worker reaches the confirmation with a reference');
  check(JSON.stringify(sent?.creationIds) === '["crimson-cascade","pink-rose-crown"]' && sent.attachmentIds.length === 0 && !('surchargeCents' in sent), 'the submission carries the chosen gallery ids and no client-side price');
  await c.close();
}
// Targets at phone width: every control on the single form is at least 44px
{
  const c = await ctxFor(320, 640), p = await c.newPage(); await p.goto(BASE + '/enquiry/'); await p.waitForTimeout(800);
  const small = await p.evaluate(() => [...document.querySelectorAll('#wiz-form :is(button,a:not(.c-chk a):not(.c-hint a),label.c-chk,summary,input:not([type=checkbox]),select,textarea)')].filter((e) => e.offsetParent && !e.classList.contains('c-sr')).map((e) => [e, e.getBoundingClientRect()]).filter(([, r]) => r.height < 44 || r.width < 44).map(([e]) => e.id || e.className));
  check(small.length === 0, `R4 form targets >= 44px ${small.join(' ')}`);
  await c.close();
}
for (const path of ['/', '/collections/', '/saved/', '/how-it-works/', '/enquiry/', '/enquiry-received/']) {
  const c = await ctxFor(390, 844), p = await c.newPage(); await p.goto(BASE + path); await p.waitForTimeout(1200);
  await p.addScriptTag({ path: axePath });
  const v = await p.evaluate(async () => (await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] } })).violations.map((x) => `${x.id}(${x.nodes.length})`));
  check(v.length === 0, `axe ${path}: ${v.join(', ') || 'no WCAG A/AA violations'}`);
  await c.close();
}
await browser.close();
if (fails.length) { console.log(`\n${fails.length} FAILED`); process.exit(1); }
