// Local synthetic browser regressions; no provider access or original-media/visual claim.
import assert from 'node:assert/strict';
import { chromium, firefox, webkit } from 'playwright-core';
import sharp from 'sharp';
import { settleAuditImages } from './media-audit-images.mjs';

const base = new URL(process.env.BASE ?? 'http://127.0.0.1:4321');
assert.ok(base.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(base.hostname));
const names = (process.env.HERO_ENGINES ?? 'chromium,firefox,webkit').split(',');
const picture = await sharp({ create: { width: 160, height: 200, channels: 3, background: '#91ae8f' } }).webp().toBuffer();
for (const name of names) {
  const type = { chromium, firefox, webkit }[name];
  assert.ok(type, 'known engine');
  const browser = await type.launch(name === 'chromium' ? (process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : { channel: 'chrome' }) : {});
  try {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const p = await context.newPage();
    const errors = [];
    p.on('pageerror', e => errors.push(String(e)));
    await p.route('**/*', r => {
      const u = new URL(r.request().url());
      if (u.origin !== base.origin) return r.abort();
      if (/\.(webp|avif|jpg|png)$/.test(u.pathname)) return r.fulfill({ contentType: 'image/webp', body: picture });
      return r.continue();
    });
    await p.clock.install();
    await p.goto(base.href);
    const orbit = p.locator('[data-orbit]');
    await p.locator('[data-orbit][data-enhanced]').waitFor();
    await orbit.focus();
    await orbit.dispatchEvent('pointerenter', { pointerType: 'mouse' });
    await orbit.dispatchEvent('pointerleave', { pointerType: 'mouse' });
    const front = () => orbit.locator('[data-front]').getAttribute('style');
    const before = await front();
    await p.clock.runFor(4500);
    assert.equal(await front(), before, 'pointerleave cannot resume while a control has focus');
    assert.equal(await orbit.evaluate(e => e.classList.contains('is-playing')), false);
    await p.keyboard.press('ArrowRight');
    assert.notEqual(await front(), before, 'keyboard navigation remains available while paused');
    const current = await front();
    await p.emulateMedia({ reducedMotion: 'reduce' });
    await p.locator('h1').click();
    await p.clock.runFor(4500);
    assert.equal(await front(), current, 'runtime reduced-motion preference stops rotation');
    assert.equal(await orbit.locator('.c-ring').evaluate(e => getComputedStyle(e).transitionDuration), '0s');
    await p.emulateMedia({ reducedMotion: 'no-preference' });
    await p.waitForFunction(() => document.querySelector('[data-orbit]').classList.contains('is-playing'));
    await p.clock.runFor(4500);
    assert.notEqual(await front(), current, 'rotation can resume after preference changes');
    const held = await front();
    await orbit.evaluate(e => {
      e.dispatchEvent(Object.assign(new Event('touchstart'), { touches: [{ clientX: 100 }] }));
      e.dispatchEvent(new PointerEvent('pointerleave', { pointerType: 'mouse' }));
    });
    await p.clock.runFor(4500);
    assert.equal(await front(), held, 'pointerleave cannot clear an active touch');
    await orbit.evaluate(e => e.dispatchEvent(new Event('touchcancel')));
    await p.clock.runFor(4500);
    assert.notEqual(await front(), held, 'cancelled touch releases its own hold');
    const beforeSwipe = await front();
    await orbit.evaluate(e => {
      e.dispatchEvent(Object.assign(new Event('touchstart'), { touches: [{ clientX: 100 }] }));
      e.dispatchEvent(Object.assign(new Event('touchend'), { changedTouches: [{ clientX: 20 }] }));
    });
    assert.notEqual(await front(), beforeSwipe, 'swipe is an alternative to buttons');
    await p.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, value: true }); document.dispatchEvent(new Event('visibilitychange')); });
    const hidden = await front();
    await p.clock.runFor(9000);
    assert.equal(await front(), hidden, 'hidden tab does not rotate');
    await p.evaluate(() => { delete document.hidden; document.dispatchEvent(new Event('visibilitychange')); });
    await orbit.getByRole('button', { name: 'Pause rotation' }).click();
    const paused = await front();
    await p.locator('h1').click();
    await p.clock.runFor(9000);
    assert.equal(await front(), paused, 'explicit pause survives focus leaving');
    assert.deepEqual(errors, []);
    await context.close();

    const nojs = await browser.newContext({ javaScriptEnabled: false });
    const fallback = await nojs.newPage();
    await fallback.goto(base.href);
    assert.equal(await fallback.locator('[data-orbit] button:visible').count(), 0, 'no dead controls without JS');
    assert.equal(await fallback.locator('[data-orbit]').getAttribute('tabindex'), null, 'no dead tab stop without JS');
    assert.ok(await fallback.locator('[data-orbit] li:first-child img').getAttribute('src'));
    await nojs.close();


    // Direct single-pointer selection, current state, hit areas, and long-session wraparound.
    const nav = await browser.newContext({ viewport: { width: 320, height: 640 }, hasTouch: true });
    const n = await nav.newPage();
    await n.route('**/*', r => {
      const u = new URL(r.request().url());
      if (u.origin !== base.origin) return r.abort();
      if (/\.(webp|avif|jpg|png)$/.test(u.pathname)) return r.fulfill({ contentType: 'image/webp', body: picture });
      return r.continue();
    });
    await n.clock.install();
    await n.goto(base.href);
    await n.locator('[data-orbit][data-enhanced]').waitFor();
    const o = n.locator('[data-orbit]');
    const slide = () => o.locator('[data-front]').evaluate(e => Number(e.style.getPropertyValue('--i')));
    assert.equal(await o.getAttribute('tabindex'), '0', 'focusable once enhanced');
    assert.ok(await o.getAttribute('aria-describedby'), 'keyboard instructions are attached');
    const dots = o.getByRole('button', { name: /^Show photograph \d of 5$/ });
    assert.equal(await dots.count(), 5);
    for (let i = 0; i < 5; i++) {
      const [w, h] = await dots.nth(i).evaluate(e => [e.offsetWidth, e.offsetHeight]); // layout size, unaffected by the entry transform
      assert.ok(w >= 24 && h >= 24, 'target size at 320px ' + name + w + 'x' + h);
    }
    assert.equal(await o.locator('[aria-current=true]').count(), 1);
    const boxes = await o.evaluate(e => [...e.querySelectorAll('.c-orb-ticks button, .c-orb-pause')].map(x => { const r = x.getBoundingClientRect(); return [r.left, r.right, x.offsetWidth, x.offsetHeight]; })); // offset size ignores the entry transform
    assert.ok(boxes.every(([, , w, h]) => w >= 44 && h >= 44), 'targets are 44px at 320px: ' + JSON.stringify(boxes));
    assert.ok(boxes.slice(0, 5).at(-1)[1] <= boxes[5][0], 'indicators clear the pause button at 320px');
    await o.getByRole('button', { name: 'Show photograph 3 of 5' }).tap();
    assert.equal(await slide(), 2, 'a tap selects a photograph without swiping');
    assert.equal(await o.getByRole('button', { name: 'Show photograph 3 of 5' }).getAttribute('aria-current'), 'true');
    await n.clock.runFor(9000);
    assert.equal(await slide(), 2, 'focus on a dot holds rotation');
    await n.locator('h1').click();
    await n.clock.runFor(4500);
    assert.notEqual(await slide(), 2, 'rotation resumes after focus leaves');
    await o.focus();
    for (let i = 0; i < 12; i++) await n.keyboard.press('ArrowRight');
    const rightEnd = await slide();
    for (let i = 0; i < 12; i++) await n.keyboard.press('ArrowLeft');
    assert.equal(await slide(), (((rightEnd - 12) % 5) + 5) % 5, 'wraps both ways with continuity');
    await n.waitForFunction(() => { const a = Number(document.querySelector('.c-ring').style.getPropertyValue('--a')); return a >= 0 && a < 5; });
    await nav.close();

    // Failed media: bounded retry, never a broken front photograph; skipped in both directions.
    for (const bad of ['gold-leaf-garden', 'white-feather-bloom']) {
      const fc = await browser.newContext({ viewport: { width: 390, height: 844 } });
      const f = await fc.newPage();
      const hits = {};
      await f.route('**/*', r => {
        const u = new URL(r.request().url());
        if (u.origin !== base.origin) return r.abort();
        if (/\.(webp|avif|jpg|png)$/.test(u.pathname)) {
          hits[u.pathname] = (hits[u.pathname] ?? 0) + 1;
          if (u.pathname.includes('/' + bad + '-')) return r.abort();
          return r.fulfill({ contentType: 'image/webp', body: picture });
        }
        return r.continue();
      });
      await f.clock.install();
      await f.goto(base.href);
      await f.locator('[data-orbit][data-enhanced]').waitFor();
      const index = bad === 'gold-leaf-garden' ? 0 : 2;
      await f.clock.runFor(2000); // one retry
      await f.waitForFunction(i => document.querySelectorAll('.c-ring li')[i].hasAttribute('data-failed'), index);
      const badHits = () => Object.entries(hits).filter(([k]) => k.includes('/' + bad + '-')).map(([, v]) => v);
      const seen = badHits();
      assert.ok(seen.every(v => v <= 2), 'one initial request plus at most one retry');
      await f.clock.runFor(30000);
      assert.deepEqual(badHits(), seen, 'failed media is not retried indefinitely');
      const ring = f.locator('.c-ring');
      if (index === 0) {
        await f.waitForFunction(() => !document.querySelector('.c-ring li').hasAttribute('data-front'));
        assert.notEqual(await ring.locator('[data-front]').getAttribute('style'), await ring.locator('li').first().getAttribute('style'), 'failed first photograph is not the front');
      }
      await f.waitForFunction(() => document.querySelectorAll('[data-orb-go]:not([hidden])').length === 4);
      assert.equal(await f.locator('[data-orb-go]:visible').count(), 4, 'a failed photograph has no selector');
      const fo = f.locator('[data-orbit]');
      await fo.focus();
      const at = () => fo.locator('[data-front]').evaluate(e => Number(e.style.getPropertyValue('--i')));
      if (index === 2) {
        await f.getByRole('button', { name: 'Show photograph 2 of 5' }).click();
        await fo.focus();
        assert.equal(await at(), 1);
        await f.keyboard.press('ArrowRight');
        assert.equal(await at(), 3, 'moving forward skips the failed photograph');
        await f.keyboard.press('ArrowLeft');
        assert.equal(await at(), 1, 'moving back skips the failed photograph');
      }
      await fc.close();
    }

    const auditContext = await browser.newContext({ reducedMotion: 'reduce' });
    const auditPage = await auditContext.newPage();
    await auditPage.route('**/media/img/white-feather-bloom-*', r => r.abort());
    await auditPage.goto(base.href);
    await auditPage.waitForFunction(() => document.querySelector('[data-orbit]').hasAttribute('data-enhanced'));
    const audit = await auditPage.evaluate(settleAuditImages);
    assert.equal(await auditPage.locator('.c-ring img[src]').count(), 5, 'strict audit explicitly loads even deferred still-mode sources');
    assert.ok(audit.every(i => i.path !== '/' && i.path !== '[missing-image-source]'), 'unloaded images are never misreported as the page URL');
    assert.ok(audit.some(i => i.path.includes('/white-feather-bloom-') && !i.ready), 'a failed deferred photo is still a failed audit entry');
    await auditContext.close();

    // Hold the first hero response: other ring requests must not compete with it.
    const limited = await browser.newContext({ viewport: { width: 390, height: 844 } });
    await limited.addInitScript(() => {
      const connection = new EventTarget(); connection.saveData = true;
      Object.defineProperty(navigator, 'connection', { configurable: true, value: connection });
    });
    const q = await limited.newPage();
    await q.clock.install();
    let releaseFirst;
    const gate = new Promise(resolve => { releaseFirst = resolve; });
    const ringRequests = [];
    const slugs = ['gold-leaf-garden', 'ruby-rose-mr-and-mrs', 'white-feather-bloom', 'pampas-and-peach-roses', 'pink-rose-crown'];
    await q.route('**/*', async r => {
      const u = new URL(r.request().url());
      if (u.origin !== base.origin) return r.abort();
      if (/\.(webp|avif|jpg|png)$/.test(u.pathname)) {
        // Other page sections use the same photographs: identify ring requests by
        // the chosen responsive width only after inspecting the ring below.
        if (slugs.some(s => u.pathname.includes('/' + s + '-'))) ringRequests.push(u.pathname);
        if (u.pathname.includes('/gold-leaf-garden-')) await gate;
        return r.fulfill({ contentType: 'image/webp', body: picture });
      }
      return r.continue();
    });
    await q.goto(base.href, { waitUntil: 'domcontentloaded' });
    await q.locator('[data-orbit][data-enhanced]').waitFor();
    const assigned = () => q.locator('.c-ring img[src]').count();
    assert.equal(await assigned(), 1, 'only first ring source assigned before its response');
    await q.evaluate(() => { navigator.connection.saveData = false; navigator.connection.dispatchEvent(new Event('change')); });
    await q.clock.runFor(4500);
    assert.equal(await assigned(), 1, 'slow first photo retains priority even beyond an autoplay interval');
    await q.evaluate(() => { navigator.connection.saveData = true; navigator.connection.dispatchEvent(new Event('change')); });
    releaseFirst();
    await q.locator('.c-ring img').first().evaluate(img => img.decode());
    assert.equal(await assigned(), 1, 'Save-Data does not preload the whole ring');
    assert.equal(await q.locator('.c-ring').evaluate(e => getComputedStyle(e).transitionDuration), '0s', 'Save-Data disables transitions');
    await q.locator('[data-orbit]').press('ArrowRight');
    assert.equal(await assigned(), 2, 'manual navigation loads the requested photograph');
    await q.getByRole('button', { name: 'Show photograph 4 of 5' }).click();
    assert.equal(await assigned(), 3, 'a dot loads only its requested photograph');
    await q.evaluate(() => { navigator.connection.saveData = false; navigator.connection.dispatchEvent(new Event('change')); });
    await q.waitForFunction(() => [...document.querySelectorAll('.c-ring img')].every(i => i.hasAttribute('src') && i.complete));
    assert.equal(await assigned(), 5, 'normal connection progressively loads the remaining ring');
    const resources = await q.evaluate(() => performance.getEntriesByType('resource').filter(e => e.initiatorType === 'img').map(e => ({ path: new URL(e.name).pathname, encodedBytes: e.encodedBodySize })));
    console.log('PASS ' + name + ' hero pause, preferences, keyboard, no-JS and progressive requests ' + JSON.stringify({ ringRequests, resources, synthetic: true }));
    await limited.close();
  } finally { await browser.close(); }
}
