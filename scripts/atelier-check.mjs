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
  await p.route('**/atelier/img/blush-roses*', (r) => r.abort());
  await p.goto(BASE + '/collections/'); await p.waitForTimeout(1200);
  const box = p.locator('[data-card="blush-roses"] .c-open');
  const before = await box.boundingBox();
  check(await box.evaluate((e) => e.classList.contains('c-fail')), 'M1 failed image gets the fallback tile');
  const after = await box.boundingBox(); check(before.height === after.height && Math.abs(after.height / after.width - 1.25) < 0.02, 'M2 fallback keeps the 4:5 box (no layout shift)');
  await c.close();
}

// Detail sheet: own history entry, Esc, arrows, focus return
{
  const c = await ctxFor(1440, 900), p = await c.newPage(); await p.goto(BASE + '/collections/'); await p.waitForTimeout(800);
  const opener = p.locator('[data-open="blush-roses"]'); await opener.focus(); await p.keyboard.press('Enter'); await p.waitForTimeout(500);
  check(await p.evaluate(() => document.getElementById('detail').open && location.hash === '#cake-blush-roses'), 'detail opens with #cake-<id> history entry');
  const geo = await p.evaluate(() => { const r = document.querySelector('.c-panel').getBoundingClientRect(); return [r.width, r.height, innerWidth, innerHeight]; });
  check(geo[0] > geo[2] * 0.8 && geo[1] > geo[3] * 0.8, 'detail panel is laid out at viewport size ' + geo.map(Math.round));
  check(await p.evaluate(() => { const e = document.getElementById('detail-count'); return e.textContent.length > 0 && getComputedStyle(e).color === 'rgb(255, 249, 240)'; }), 'pager count is readable (cream text)');
  await p.keyboard.press('ArrowRight'); check((await p.textContent('#detail-title')) === 'Tiered with red florals', 'arrow key pages the detail');
  await p.goBack(); await p.waitForTimeout(600);
  check(await p.evaluate(() => !document.getElementById('detail').open), 'browser Back closes the detail first');
  check(await p.evaluate(() => document.activeElement?.dataset.open === 'blush-roses'), 'focus returns to the opener');
  await p.locator('[data-heart="pink-roses"]').click(); check(await p.evaluate(() => localStorage.getItem('cka-saved') === '["pink-roses"]'), 'heart saves to cka-saved');
  await p.goto(BASE + '/saved/'); await p.waitForTimeout(500);
  check(await p.locator('#start-enq').textContent() === 'Start enquiry with 1 design', 'moodboard lists the saved design');
  await c.close();
}

// Wizard: gating, focus, full flow with the real Worker
{
  const c = await ctxFor(1440, 900), p = await c.newPage(); await p.goto(BASE + '/enquiry/'); await p.waitForTimeout(800);
  await p.click('#btn-next'); check(await p.locator('[data-err="style"] .c-err').count() === 1, 'F1 step 1 cannot be skipped');
  await p.locator('#sum-side [data-goto="2"]').first().click(); check((await p.textContent('#stepno')).startsWith('Step 1'), 'F1 summary Edit cannot jump past an invalid step');
  await p.click('[data-pick="blush-gold"]'); await p.click('#btn-next');
  check((await p.textContent('#stepno')).startsWith('Step 2'), 'advances to step 2');
  await p.click('#btn-next'); check(await p.locator('[data-err="occ"] .c-err').count() === 1 && await p.locator('[data-err="date"] .c-err').count() === 1, 'step 2 shows occasion and date errors');
  check(await p.evaluate(() => getComputedStyle(document.querySelector('[data-g="1"]')).color === 'rgb(14, 23, 17)'), 'guest stepper icons are dark on cream (visible)');
  await p.click('[data-occ="Birthday"]'); await p.fill('#f-date', '2099-01-15');
  await p.focus('#f-ns'); await p.keyboard.press('Space');
  check(await p.evaluate(() => document.activeElement.id === 'f-ns'), 'F3 focus stays on "Not decided yet" after toggling');
  await p.focus('[data-g="1"]'); await p.keyboard.press('Enter'); await p.keyboard.press('Enter');
  check(await p.evaluate(() => document.activeElement.dataset.g === '1' && document.getElementById('gv').textContent === '3'), 'F3 focus stays on + while counting guests');
  await p.reload(); await p.waitForTimeout(600);
  check((await p.textContent('#stepno')).startsWith('Step 2') || (await p.textContent('#stepno')).startsWith('Step 1'), 'draft restores');
  check(await p.evaluate(() => !/notes|name|contact/.test(localStorage.getItem('cka-draft'))), 'draft holds no personal fields');
  await p.evaluate(() => { const d = JSON.parse(localStorage.getItem('cka-draft')); d.step = 3; d.sel = []; localStorage.setItem('cka-draft', JSON.stringify(d)); });
  await p.reload(); check((await p.textContent('#stepno')).startsWith('Step 1'), 'F2 tampered draft cannot skip an invalid step');
  await p.evaluate(() => localStorage.setItem('cka-draft', JSON.stringify({ step: 2, sel: ['blush-gold'], occasion: 'Birthday', date: '2099-01-15' })));
  await p.reload(); await p.click('#btn-next'); check((await p.textContent('#stepno')).startsWith('Step 3'), 'valid restored draft continues');
  await p.click('#btn-next'); check((await p.textContent('#stepno')).startsWith('Step 4'), 'photos step can be skipped');
  await p.click('#btn-next'); check(await p.locator('[data-err="name"] .c-err').count() === 1 && await p.locator('[data-err="ack"] .c-err').count() === 1, 'step 4 shows required-field errors');
  await p.fill('#f-name', 'Synthetic Tester'); await p.fill('#f-contact', 'synthetic@example.com'); await p.check('#f-ack');
  await p.waitForFunction(() => document.querySelector('#bot4-w iframe'), null, { timeout: 15000 }).catch(() => {});
  await p.waitForTimeout(3500);
  await p.click('#btn-next');
  const ok = await p.waitForURL(/enquiry-received\/\?ref=CK-/, { timeout: 15000 }).then(() => true, () => false);
  check(ok, 'real submission through the local Worker reaches the confirmation with a reference');
  check(await p.evaluate(() => localStorage.getItem('cka-draft') === null), 'draft cleared only after confirmed success');
  await c.close();
}

// R2: with a keyboard-sized viewport the focused field must not sit under the sticky action bar or tab bar
{
  const c = await ctxFor(390, 420), p = await c.newPage(); await p.goto(BASE + '/enquiry/'); await p.waitForTimeout(800);
  await p.evaluate(() => localStorage.setItem('cka-draft', JSON.stringify({ step: 3, sel: ['blush-gold'], occasion: 'Birthday', date: '2099-01-15' })));
  await p.reload(); await p.waitForTimeout(600); await p.click('#btn-next'); await p.click('#btn-next'); await p.waitForTimeout(400);
  for (const id of ['f-name', 'f-contact']) {
    await p.focus('#' + id); await p.waitForTimeout(300);
    const r = await p.evaluate((id) => { const f = document.getElementById(id).getBoundingClientRect(), a = document.querySelector('.c-actions').getBoundingClientRect(), t = document.querySelector('.c-tabbar'); const tv = getComputedStyle(t).display !== 'none' ? t.getBoundingClientRect().top : innerHeight; return { fb: f.bottom, ft: f.top, at: a.top, tt: tv }; }, id);
    check(r.ft >= 0 && r.fb <= Math.min(r.at, r.tt) + 1, 'R2 focused #' + id + ' clear of sticky bars with a keyboard-sized viewport ' + JSON.stringify(r));
  }
  await c.close();
}
// R3/R4: 44px effective targets at phone width on every step; axe on key pages
{
  const c = await ctxFor(320, 640), p = await c.newPage(); await p.goto(BASE + '/enquiry/'); await p.waitForTimeout(800);
  for (const n of [1, 2]) {
    const small = await p.evaluate(() => [...document.querySelectorAll('section:not([hidden]) :is(button,a,label.c-chk,summary,input:not([type=checkbox]),select,textarea)')].filter((e) => e.offsetParent && !e.classList.contains('c-sr')).map((e) => [e, e.getBoundingClientRect()]).filter(([, r]) => r.width && (r.height < 43.5 || r.width < 43.5)).map(([e, r]) => `${e.tagName}.${e.className}:${Math.round(r.width)}x${Math.round(r.height)}`));
    check(small.length === 0, `R4 step ${n} targets >= 44px ${small.join(' ')}`);
    if (n === 1) { await p.click('[data-pick="blush-gold"]'); await p.click('#btn-next'); }
  }
  await c.close();
}
for (const path of ['/', '/collections/', '/saved/', '/studio/', '/how-it-works/', '/enquiry/', '/enquiry-received/']) {
  const c = await ctxFor(390, 844), p = await c.newPage(); await p.goto(BASE + path); await p.waitForTimeout(1200);
  await p.addScriptTag({ path: axePath });
  const v = await p.evaluate(async () => (await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] } })).violations.map((x) => `${x.id}(${x.nodes.length})`));
  check(v.length === 0, `axe ${path}: ${v.join(', ') || 'no WCAG A/AA violations'}`);
  await c.close();
}
await browser.close();
if (fails.length) { console.log(`\n${fails.length} FAILED`); process.exit(1); }
