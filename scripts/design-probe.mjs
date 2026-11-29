// Interaction evidence for the Design Lab: node scripts/design-probe.mjs  (needs `npm run dev`). Edge emulation, not a physical device.
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';
const BASE = process.env.BASE ?? 'http://127.0.0.1:4321', out = 'docs/qa/visuals/phase-1';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: 'msedge' });
const errs = [];
const mk = async (w, h, opts = {}) => { const c = await browser.newContext({ viewport: { width: w, height: h }, isMobile: w < 800, hasTouch: w < 800, ...opts }); const p = await c.newPage(); p.on('pageerror', (e) => errs.push(String(e))); p.on('console', (m) => m.type() === 'error' && errs.push(m.text())); return p; };
const shot = (p, n) => p.screenshot({ path: `${out}/${n}.png` });

let p = await mk(390, 844);
await p.goto(BASE + '/'); await p.waitForTimeout(2500);
// reveal blocks after scrolling through the page
await p.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 400) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 80)); } });
console.log('unrevealed after scroll:', await p.evaluate(() => document.querySelectorAll('.reveal:not(.in)').length));
await p.evaluate(() => scrollTo(0, 0));
// candle
await p.click('#candle'); await p.waitForTimeout(500); await shot(p, 'probe-390-candle');
console.log('wish:', await p.textContent('#wish'));
// chooser states
await p.locator('.chooser').scrollIntoViewIfNeeded(); await p.evaluate(() => document.querySelector('.layers').scrollIntoView());
for (const k of ['floral', 'vintage', 'celebration', 'minis']) { await p.locator(`#style-${k}`).click(); await p.waitForTimeout(1600); await shot(p, `probe-390-chooser-${k}`); }
await p.locator('[data-step="1"]').click(); await p.waitForTimeout(300);
console.log('after next from minis checked:', await p.evaluate(() => document.querySelector('input[name=style]:checked').value));
// keyboard on radios
await p.locator('#style-floral').focus(); await p.keyboard.press('ArrowDown'); console.log('arrow ->', await p.evaluate(() => document.querySelector('input[name=style]:checked').value));
// footer box closed
await p.evaluate(() => scrollTo(0, document.body.scrollHeight)); await p.waitForTimeout(800); await shot(p, 'probe-390-footer');
// menu sheet
await p.evaluate(() => scrollTo(0, 0)); await p.click('.menu-btn'); await p.waitForTimeout(900); await shot(p, 'probe-390-menu');
await p.keyboard.press('Escape'); await p.waitForTimeout(200);
console.log('menu closed by Escape:', await p.evaluate(() => !document.querySelector('#menu').matches(':popover-open')), 'focus on:', await p.evaluate(() => document.activeElement.className));
// loader on a slow navigation
await p.route('**/story/', async (r) => { await new Promise((x) => setTimeout(x, 1800)); r.continue(); });
await p.evaluate(() => document.querySelector('a[href="/story/"]').click());
await p.waitForTimeout(900); await shot(p, 'probe-390-loader');
console.log('loader visible:', await p.evaluate(() => !document.getElementById('loader')?.hidden));
await p.waitForTimeout(2500); console.log('arrived:', p.url());
await p.close();

// desktop: chooser + footer + transition frame
p = await mk(1440, 900);
await p.goto(BASE + '/'); await p.waitForTimeout(2200);
await p.evaluate(() => document.querySelector('.layers').scrollIntoView()); await p.locator("#style-celebration").click(); await p.waitForTimeout(1600); await shot(p, 'probe-1440-chooser-celebration');
await p.locator("#style-minis").click(); await p.waitForTimeout(1600); await shot(p, 'probe-1440-chooser-minis');
await p.locator("#style-vintage").click(); await p.waitForTimeout(1600); await shot(p, 'probe-1440-chooser-vintage');
await p.evaluate(() => scrollTo(0, document.body.scrollHeight)); await p.waitForTimeout(800); await shot(p, 'probe-1440-footer');
await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(300);
await p.click('.nav-wide a[href="/menu/"]'); for (const t of [120, 250]) { await p.waitForTimeout(t); await shot(p, `probe-1440-transition-${t}`).catch(() => {}); }
await p.waitForTimeout(1200); await shot(p, 'probe-1440-menu-page');
await p.close();

// reduced motion + no JS
p = await mk(390, 844, { reducedMotion: 'reduce' }); await p.goto(BASE + '/'); await p.waitForTimeout(1200); await shot(p, 'probe-390-reduced'); await p.close();
const c = await browser.newContext({ viewport: { width: 390, height: 844 }, javaScriptEnabled: false }); p = await c.newPage(); await p.goto(BASE + '/'); await p.waitForTimeout(800); await shot(p, 'probe-390-nojs'); await p.close();
console.log('errors:', errs.length ? errs.slice(0, 5) : 'none');
await browser.close();
