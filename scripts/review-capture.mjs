// Local-only visual evidence: never visits the deployed site, submits forms or sends notifications.
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import { classifyReviewImages, reviewCapturePlan, isCompleteReview } from './review-image-lib.mjs';
const out = process.argv[2] ?? 'review-evidence';
const preview = 'http://127.0.0.1:4322', dev = 'http://127.0.0.1:4321';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL ?? 'chrome' });
const strict = process.env.REVIEW_ALLOW_MISSING_LEGACY !== '1';
const evidence = { commit: process.env.GITHUB_SHA ?? 'local', method: 'Chrome localhost preview build; open enquiry from dev; reduced motion; no CPU/network throttling; external requests blocked; early lab observations only, cumulative layout movement not session-window CLS', strictMedia: strict, completeMedia: false, cases: [] };
const plan = reviewCapturePlan();
evidence.plannedCases = plan.map(({ name }) => name);
try {
  for (const { width, height, path, mode, name } of plan) {
    const base = mode === 'preview' ? preview : dev;
    const c = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
    const p = await c.newPage();
    p.setDefaultTimeout(15000); p.setDefaultNavigationTimeout(20000);
    const errors = [];
    p.on('pageerror', e => errors.push(String(e)));
    await p.route('**/*', r => new URL(r.request().url()).origin === base ? r.continue() : r.abort());
    await p.addInitScript(() => {
      window.reviewMetrics = { lcp: null, cls: 0, shifts: [], fallbackHiddenMs: null, fontReadyMs: null, shiftObserverSupported: false };
      try { new PerformanceObserver(list => { for (const e of list.getEntries()) window.reviewMetrics.lcp = e.startTime; }).observe({ type: 'largest-contentful-paint', buffered: true }); } catch {}
      try {
        new PerformanceObserver(list => {
          const m = window.reviewMetrics;
          for (const e of list.getEntries()) {
            if (e.hadRecentInput) continue;
            m.cls += e.value;
            // Local synthetic pages only. Never collect text, values, URLs or markup.
            const rect = r => [r.x, r.y, r.width, r.height].map(Math.round);
            const sources = (e.sources ?? []).slice(0, 5).map(s => {
              const n = s.node;
              return {
                tag: n?.nodeName ?? null,
                id: n?.id || n?.parentElement?.closest('[id]')?.id || null,
                previous: rect(s.previousRect), current: rect(s.currentRect),
              };
            });
            m.shifts.push({ timeMs: Math.round(e.startTime), value: e.value, sources });
            m.shifts.sort((a,b) => b.value - a.value);
            if (m.shifts.length > 10) m.shifts.length = 10;
          }
        }).observe({ type: 'layout-shift', buffered: true });
        window.reviewMetrics.shiftObserverSupported = PerformanceObserver.supportedEntryTypes.includes('layout-shift');
      } catch {}
      // Distinguish form initialization from late font settlement; neither is assumed causal.
      if (location.pathname === '/enquiry/') {
        const observer = new MutationObserver(records => {
          if (records.some(r => r.target.id === 'form-unavailable' && r.target.hidden)) {
            window.reviewMetrics.fallbackHiddenMs = Math.round(performance.now());
            observer.disconnect();
          }
        });
        observer.observe(document, { subtree: true, attributes: true, attributeFilter: ['hidden'] });
      }
    });
    try {
      await p.goto(base + path, { waitUntil: 'load' });
      await p.evaluate(async () => { await Promise.race([document.fonts.ready, new Promise((_, reject) => setTimeout(() => reject(new Error('font readiness timed out')), 8000))]); window.reviewMetrics.fontReadyMs = Math.round(performance.now()); await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); });
      // Preserve an unmodified initial frame separately; it can expose late image paint.
      await p.screenshot({ path: join(out, name + '-initial.png'), animations: 'disabled' });
      const metrics = await p.evaluate(() => ({
        ...window.reviewMetrics,
        overflow: document.documentElement.scrollWidth - innerWidth,
        heroAboveTab: (() => { const cta = document.querySelector('.c-hero .c-gold'), tab = document.querySelector('.c-tabbar'); return cta && tab && getComputedStyle(tab).display !== 'none' ? cta.getBoundingClientRect().bottom <= tab.getBoundingClientRect().top : null; })(),
        resources: performance.getEntriesByType('resource').filter(e => ['img','video','css','script','link'].includes(e.initiatorType)).map(e => ({ path: new URL(e.name).pathname, transferBytes: e.transferSize, encodedBytes: e.encodedBodySize })),
      }));
      assert.ok(metrics.overflow <= 0, name + ': horizontal overflow');
      if (path === '/enquiry/' && mode === 'dev') {
        assert.equal(metrics.shiftObserverSupported, true, name + ': layout shift attribution supported');
        assert.ok(metrics.shifts.length <= 10 && metrics.shifts.every(s => s.sources.length <= 5), name + ': bounded attribution');
        console.log('LAYOUT ' + name + ' ' + JSON.stringify({ cumulativeShift: metrics.cls, fallbackHiddenMs: metrics.fallbackHiddenMs, fontReadyMs: metrics.fontReadyMs, shifts: metrics.shifts }));
      }
      if (path === '/enquiry/') {
        if (mode === 'dev') assert.equal(await p.locator('#wiz-form').count(), 1, 'open local form');
        else {
          assert.equal(await p.locator('form, input[type=file]').count(), 0, name + ': closed preview has no form or file input');
          assert.ok((await p.locator('main').innerText()).includes('your date, serving size, flavour and theme, up to three optional inspiration pictures and additional comments'), name + ': approved enquiry fields');
          assert.equal(await p.getByRole('link', { name: 'Message on Instagram', exact: true }).count(), 1, name + ': alternative contact link');
        }
      }
      if (path === '/' && width < 800) assert.equal(metrics.heroAboveTab, true, name + ': hero CTA above tab bar');
      // The initial metrics above are not affected by explicit decoding for the review frame.
      if (path === '/') await p.locator('.c-orbit li[data-front] img').evaluate(async img => {
        await img.decode().catch(() => {});
        // Gallery media is gitignored: a runner without it shows a missing photograph, which the evidence README must not call a pass.
        if (!img.naturalWidth) console.log('WARNING: hero photograph not available in this run');
      });
      await p.evaluate(async () => { await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); });
      await p.screenshot({ path: join(out, name + '.png'), animations: 'disabled' });
      await p.evaluate(async () => {
        for (let y = 0; y < document.documentElement.scrollHeight; y += 450) {
          scrollTo(0,y); await new Promise(r => setTimeout(r,40));
        }
        scrollTo(0,0);
        // The initial transfer observation above is untouched. Eagerly settle tracked images only for the full-page review capture.
        const approved = [...document.images];
        for (const i of approved) i.loading = 'eager';
        await Promise.race([Promise.all(approved.map(i => i.decode().catch(() => {}))), new Promise((_, reject) => setTimeout(() => reject(new Error('approved image readiness timed out')), 8000))]);
      });
      const images = await p.evaluate(() => [...document.images].map(i => ({ path: new URL(i.currentSrc || i.src, location.href).pathname, ready: i.complete && i.naturalWidth > 0 })));
      const media = classifyReviewImages(images, strict);
      assert.deepEqual(errors, [], name + ': uncaught errors');
      if (width !== 320) await p.screenshot({ path: join(out,name+'-full.png'), fullPage:true, animations:'disabled' });
      // Capture the owner's open-menu screenshot separately, after initial-render metrics.
      let menuState = null;
      if (path === '/' && width < 600) {
        const opener = p.getByRole('button', { name: 'Open menu', exact: true });
        const dialog = p.getByRole('dialog', { name: 'Menu', exact: true });
        await opener.click();
        await dialog.waitFor({ state: 'visible' });
        const labels = (await dialog.getByRole('link').allTextContents()).map(s => s.trim());
        assert.deepEqual(labels, ['How to place an order', 'Menu and Pricing', 'Size guide', 'Cake care', 'Story', 'Questions', 'Privacy', 'Find us on Instagram'], name + ': owner-approved menu labels');
        const close = dialog.getByRole('button', { name: 'Close menu', exact: true });
        assert.equal(await close.evaluate(e => document.activeElement === e), true, name + ': menu opening focus');
        const file = name + '-menu-open.png';
        await p.screenshot({ path: join(out, file), animations: 'disabled' });
        await p.keyboard.press('Escape');
        await dialog.waitFor({ state: 'hidden' });
        assert.equal(await opener.evaluate(e => document.activeElement === e), true, name + ': menu Escape restores focus');
        await opener.click();
        await dialog.waitFor({ state: 'visible' });
        await dialog.getByRole('link', { name: 'Menu and Pricing', exact: true }).click();
        await p.waitForURL(base + '/menu/');
        assert.equal(await p.locator('h1').textContent(), 'Baked from scratch, made to your occasion', name + ': menu link reaches actual menu');
        menuState = { file, labels, escapeRestoresFocus: true, pricingNavigation: true };
        assert.deepEqual(errors, [], name + ': uncaught menu interaction errors');
      }
      evidence.cases.push({ name, mode: base === preview ? 'built preview' : 'dev open form', ...metrics, media, ...(menuState ? { menuState } : {}) });
      assert.deepEqual(media.missingRequired, [], name + ': required images');
      console.log('PASS ' + name + ' overflow=' + metrics.overflow + ' earlyLCP=' + metrics.lcp + ' cumulativeShift=' + metrics.cls + ' missingLegacy=' + media.missingLegacy.length + ' completeMedia=' + media.complete);
    } finally { await c.close(); }
  }
} finally {
  await browser.close();
  evidence.completeMedia = isCompleteReview(plan, evidence.cases);
  writeFileSync(join(out,'observations.json'),JSON.stringify(evidence,null,2)+'\n');
}
