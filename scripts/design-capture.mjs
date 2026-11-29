// Design review capture: node scripts/design-capture.mjs <label> [path ...]  -> docs/qa/visuals/phase-1/<label>-<w>-<slug>.png
// Needs `npm run dev` running. Edge emulation, synthetic public pages only; not a physical device.
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';
const [label = 'shot', ...paths] = process.argv.slice(2);
const BASE = process.env.BASE ?? 'http://127.0.0.1:4321', out = 'docs/qa/visuals/phase-1';
mkdirSync(out, { recursive: true });
const sizes = [[390, 844], [768, 1024], [1440, 900], [320, 640]];
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL ?? 'msedge' });
for (const [w, h] of sizes) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, isMobile: w < 800, hasTouch: w < 800 });
  const page = await ctx.newPage();
  for (const p of paths.length ? paths : ['/']) {
    await page.goto(BASE + p, { waitUntil: 'load' });
    await page.waitForTimeout(2200); // entrance sequences settle
    await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 500) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 60)); } scrollTo(0, 0); });
    await page.waitForTimeout(600);
    const slug = p.replace(/\//g, '_') || '_';
    await page.screenshot({ path: `${out}/${label}-${w}${slug}.png` });
    if (w !== 320) await page.screenshot({ path: `${out}/${label}-${w}${slug}-full.png`, fullPage: true });
    const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    console.log(`${label} ${w}x${h} ${p} overflow=${over}`);
  }
  await ctx.close();
}
await browser.close();
