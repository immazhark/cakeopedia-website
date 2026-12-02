// Cross-engine layout smoke: no horizontal overflow and no console/page errors at key widths.
// Usage: BASE=http://127.0.0.1:4321 node scripts/responsive-check.mjs   (engines: chromium, firefox, webkit)
import { chromium, firefox, webkit } from 'playwright-core';
const BASE = process.env.BASE || 'http://127.0.0.1:4321';
const pages = ['/', '/collections/', '/collections/floral/', '/collections/custom-theme/', '/collections/vintage/', '/menu/', '/enquiry/', '/story/', '/faq/', '/size-guide/', '/cake-care/', '/how-it-works/', '/saved/', '/privacy/'];
const sizes = [[320, 900], [360, 900], [375, 900], [390, 900], [412, 900], [430, 900], [667, 375], [844, 390], [932, 430], [768, 1024], [1024, 768], [1440, 900], [2560, 1300]]; // portrait phones, landscape phones, tablets, desktop, ultra-wide
let bad = 0;
// ENGINES=webkit and WIDTHS=320,390,1440 narrow a slow run; the default is every engine at every size.
const only = (process.env.ENGINES ?? 'chromium,firefox,webkit').split(','), widths = process.env.WIDTHS?.split(',').map(Number);
for (const [name, type] of Object.entries({ chromium, firefox, webkit }).filter(([n]) => only.includes(n))) {
  const browser = await type.launch(name === 'chromium' ? { channel: 'chrome' } : {});
  for (const [w, h] of sizes.filter(([w]) => !widths || widths.includes(w))) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h } });
    const page = await ctx.newPage(); const errs = []; page.setDefaultTimeout(20000);
    page.on('pageerror', (e) => errs.push(String(e))); page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
    for (const p of pages) {
      errs.length = 0;
      try { await page.goto(BASE + p, { waitUntil: 'load' }); } catch (e) { bad++; console.log(`FAIL ${name} ${w}x${h} ${p} ${String(e).slice(0, 100)}`); continue; }
      await page.waitForTimeout(300);
      const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      if (over > 0 || errs.length) { bad++; console.log(`FAIL ${name} ${w}x${h} ${p} overflow=${over} errors=${errs.join(' | ').slice(0, 160)}`); }
    }
    await ctx.close(); console.log(`ok ${name} ${w}x${h}`);
  }
  await browser.close(); console.log(`done ${name}`);
}
console.log(bad ? `${bad} failures` : 'all pages clean'); process.exit(bad ? 1 : 0);
