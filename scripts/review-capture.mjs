// Local-only visual evidence: never visits the deployed site, submits forms or sends notifications.
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
const out = process.argv[2] ?? 'review-evidence';
const preview = 'http://127.0.0.1:4322', dev = 'http://127.0.0.1:4321';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL ?? 'chrome' });
const evidence = { commit: process.env.GITHUB_SHA ?? 'local', method: 'Chrome localhost preview build; open enquiry from dev; reduced motion; no CPU/network throttling; external requests blocked; lab observations only', cases: [] };
try {
  for (const [width, height] of [[320,568],[390,844],[1440,900]]) {
    for (const [path, base] of [['/', preview], ['/collections/', preview], ['/studio/', preview], ['/menu/', preview], ['/enquiry/', dev]]) {
      const c = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
      const p = await c.newPage();
      p.setDefaultTimeout(15000); p.setDefaultNavigationTimeout(20000);
      const errors = [];
      p.on('pageerror', e => errors.push(String(e)));
      await p.route('**/*', r => new URL(r.request().url()).origin === base ? r.continue() : r.abort());
      await p.addInitScript(() => {
        window.reviewMetrics = { lcp: null, cls: 0 };
        try { new PerformanceObserver(list => { for (const e of list.getEntries()) window.reviewMetrics.lcp = e.startTime; }).observe({ type: 'largest-contentful-paint', buffered: true }); } catch {}
        try { new PerformanceObserver(list => { for (const e of list.getEntries()) if (!e.hadRecentInput) window.reviewMetrics.cls += e.value; }).observe({ type: 'layout-shift', buffered: true }); } catch {}
      });
      try {
        await p.goto(base + path, { waitUntil: 'load' });
        await p.evaluate(async () => { await Promise.race([document.fonts.ready, new Promise((_, reject) => setTimeout(() => reject(new Error('font readiness timed out')), 8000))]); await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); });
        const slug = path === '/' ? 'home' : path.replaceAll('/', '');
        const name = width + 'x' + height + '-' + slug;
        await p.screenshot({ path: join(out, name + '.png'), animations: 'disabled' });
        const metrics = await p.evaluate(() => ({
          ...window.reviewMetrics,
          overflow: document.documentElement.scrollWidth - innerWidth,
          heroAboveTab: (() => { const cta = document.querySelector('.c-hero .c-gold'), tab = document.querySelector('.c-tabbar'); return cta && tab && getComputedStyle(tab).display !== 'none' ? cta.getBoundingClientRect().bottom <= tab.getBoundingClientRect().top : null; })(),
          resources: performance.getEntriesByType('resource').filter(e => ['img','video','css','script','link'].includes(e.initiatorType)).map(e => ({ path: new URL(e.name).pathname, transferBytes: e.transferSize, encodedBytes: e.encodedBodySize })),
        }));
        assert.ok(metrics.overflow <= 0, name + ': horizontal overflow');
        if (path === '/enquiry/') assert.equal(await p.locator('#wiz-form').count(), 1, 'open local form');
        if (path === '/' && width < 800) assert.equal(metrics.heroAboveTab, true, name + ': hero CTA above tab bar');
        if (path === '/' || path === '/studio/') assert.equal(await p.locator('#studio-video').getAttribute('src'), null, name + ': no MP4 attached under reduced motion');
        await p.evaluate(async () => {
          for (let y = 0; y < document.documentElement.scrollHeight; y += 450) {
            scrollTo(0,y); await new Promise(r => setTimeout(r,40));
          }
          scrollTo(0,0);
          // The initial transfer observation above is untouched. Eagerly settle tracked images only for the full-page review capture.
          const approved = [...document.images].filter(i => /\/(?:atelier|brand)\//.test(new URL(i.currentSrc || i.src, location.href).pathname));
          for (const i of approved) i.loading = 'eager';
          await Promise.race([Promise.all(approved.map(i => i.decode().catch(() => {}))), new Promise((_, reject) => setTimeout(() => reject(new Error('approved image readiness timed out')), 8000))]);
        });
        const brokenApproved = await p.evaluate(() => [...document.images].filter(i => /\/(?:atelier|brand)\//.test(new URL(i.currentSrc || i.src,location.href).pathname) && (!i.complete || i.naturalWidth === 0)).map(i => new URL(i.currentSrc || i.src,location.href).pathname));
        assert.deepEqual(brokenApproved, [], name + ': approved tracked images');
        assert.deepEqual(errors, [], name + ': uncaught errors');
        if (width !== 320) await p.screenshot({ path: join(out,name+'-full.png'), fullPage:true, animations:'disabled' });
        evidence.cases.push({ name, mode: base === preview ? 'built preview' : 'dev open form', ...metrics, brokenApproved });
        console.log('PASS ' + name + ' overflow=' + metrics.overflow + ' LCP=' + metrics.lcp + ' CLS=' + metrics.cls);
      } finally { await c.close(); }
    }
  }
} finally {
  await browser.close();
  writeFileSync(join(out,'observations.json'),JSON.stringify(evidence,null,2)+'\n');
}
