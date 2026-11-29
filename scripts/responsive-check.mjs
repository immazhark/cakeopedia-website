// Cross-engine layout smoke: no horizontal overflow and no console/page errors at key widths.
// Usage: BASE=http://127.0.0.1:4321 node scripts/responsive-check.mjs   (engines: chromium, firefox, webkit)
import { chromium, firefox, webkit } from 'playwright-core';
const BASE = process.env.BASE || 'http://127.0.0.1:4321';
const pages = ['/', '/collections/', '/collections/floral/', '/creations/', '/menu/', '/enquiry/', '/story/', '/faq/', '/size-guide/', '/cake-care/', '/how-it-works/', '/saved/', '/privacy/', '/studio/'];
const widths = [320, 375, 390, 430, 768, 1024, 1440, 2560];
let bad = 0;
for (const [name, type] of Object.entries({ chromium, firefox, webkit })) {
  const browser = await type.launch(name === 'chromium' ? { channel: 'chrome' } : {});
  for (const w of widths) {
    const ctx = await browser.newContext({ viewport: { width: w, height: 900 } });
    const page = await ctx.newPage(); const errs = [];
    page.on('pageerror', (e) => errs.push(String(e))); page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
    for (const p of pages) {
      errs.length = 0;
      await page.goto(BASE + p, { waitUntil: 'load' }); await page.waitForTimeout(300);
      const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      if (over > 0 || errs.length) { bad++; console.log(`FAIL ${name} ${w}px ${p} overflow=${over} errors=${errs.join(' | ').slice(0, 160)}`); }
    }
    await ctx.close();
  }
  await browser.close(); console.log(`done ${name}`);
}
console.log(bad ? `${bad} failures` : 'all pages clean'); process.exit(bad ? 1 : 0);
