// Screenshot capture for fidelity review against the frozen screenshots: node scripts/atelier-capture.mjs [outDir] [path ...]
// Needs `npm run dev` running. Edge emulation of synthetic public pages only; not a physical device.
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';
const [out = 'docs/qa/visuals/atelier', ...paths] = process.argv.slice(2);
const BASE = process.env.BASE ?? 'http://127.0.0.1:4321';
mkdirSync(out, { recursive: true });
const sizes = [[390, 844], [1440, 900], [320, 640], [320, 568], [768, 1024]];
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL ?? 'msedge' });
for (const [w, h] of sizes) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, isMobile: w < 800, hasTouch: w < 800 });
  const page = await ctx.newPage();
  for (const p of paths.length ? paths : ['/']) {
    await page.goto(BASE + p, { waitUntil: 'load' });
    await page.waitForTimeout(1800);
    await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 400) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 50)); } scrollTo(0, 0); });
    await page.waitForTimeout(500);
    const slug = p.replace(/[/?=&#]/g, '_') || '_';
    await page.screenshot({ path: `${out}/${w}x${h}${slug}.png` });
    if (w === 390 || w === 1440) await page.screenshot({ path: `${out}/${w}x${h}${slug}-full.png`, fullPage: true });
    console.log(`${w}x${h} ${p} overflow=${await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)}`);
  }
  await ctx.close();
}
await browser.close();
