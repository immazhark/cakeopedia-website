// Captures the frozen screenshot set's states from the running app: node scripts/atelier-states.mjs [outDir]  (needs npm run dev; synthetic data only)
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';
const out = process.argv[2] ?? 'docs/qa/visuals/atelier-states', BASE = process.env.BASE ?? 'http://127.0.0.1:4321';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL ?? 'msedge' });
for (const [name, w, h] of [['mobile', 390, 844], ['desktop', 1440, 900]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, isMobile: w < 800, hasTouch: w < 800 });
  const p = await ctx.newPage(); const shot = (n) => p.screenshot({ path: `${out}/${name}-${n}.png` });
  await p.goto(BASE + '/enquiry/'); await p.waitForTimeout(800); await shot('design-1');
  await p.click('#btn-next'); await shot('design-errors');
  await p.fill('#f-date', '2099-05-10'); await p.selectOption('#f-size', { index: 1 }); await p.selectOption('#f-serv', '25'); await p.selectOption('#f-flavour', 'Not sure yet'); await p.fill('#f-theme', 'Pink floral'); await p.fill('#f-name', 'Synthetic'); await p.fill('#f-contact', 'synthetic@example.com'); await shot('design-filled');
  await p.goto(BASE + '/collections/'); await p.waitForTimeout(800); await shot('collections');
  await p.goto(BASE + '/collections/floral/'); await p.waitForTimeout(800);
  await p.locator('[data-pick="blush-rose-marble"]').click(); await p.locator('[data-pick="crimson-cascade"]').click(); await shot('gallery');
  await p.locator('[data-open="blush-rose-marble"]').click(); await p.waitForTimeout(700); await shot('viewer');
  await p.goBack(); await p.waitForTimeout(500);
  if (w < 800) { await p.click('#menu-btn'); await p.waitForTimeout(600); await shot('menu'); await p.keyboard.press('Escape'); await p.waitForTimeout(500); }
  await p.goto(BASE + '/saved/'); await p.waitForTimeout(800); await shot('saved');
  for (const [route, n] of [['/how-it-works/', 'how'], ['/enquiry-received/?ref=CK-00000000-0000-4000-8000-000000000000', 'sent']]) { await p.goto(BASE + route); await p.waitForTimeout(1200); await shot(n); }
  await ctx.close();
}
await browser.close();
