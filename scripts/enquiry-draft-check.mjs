// Browser proof that the enquiry draft survives normal navigation (gallery visit, Back/Forward, reload) with synthetic transports only.
// Needs the local site running (npm run dev). Not a live Turnstile, Worker or real-device test.
import assert from 'node:assert/strict';
import { chromium, firefox, webkit } from 'playwright-core';
import sharp from 'sharp';

const base = new URL(process.env.BASE ?? 'http://127.0.0.1:4321');
assert.ok(['127.0.0.1', 'localhost'].includes(base.hostname) && base.protocol === 'http:', 'local synthetic tests only');
const picture = await sharp({ create: { width: 160, height: 120, channels: 3, background: '#91ae8f' } }).png().toBuffer();
const receipt = 'CK-3f0c1c52-8f3e-4a7e-9f5b-0d2d6e8e6a11';
const widget = "window.turnstile={render(el,o){this.o=o;return 'w'},reset(){queueMicrotask(()=>this.o.callback('synthetic-test-token'))},remove(){}};window.syntheticUnlock=()=>window.turnstile.o.callback('synthetic-test-token');";
const values = { '#f-date': '2099-01-15', '#f-theme': 'Synthetic floral theme', '#f-notes': 'Synthetic note\nsecond line', '#f-name': 'Synthetic Tester', '#f-contact': '(512) 555-0100', '#f-servings': '64' };
const read = (page) => page.evaluate(() => Object.fromEntries(['f-date', 'f-size', 'f-serv', 'f-servings', 'f-flavour', 'f-theme', 'f-notes', 'f-name', 'f-contact'].map((i) => [i, document.getElementById(i).value]).concat([['kind', document.querySelector('[data-kind][aria-pressed=true]').dataset.kind], ['ack', document.getElementById('f-ack').checked]])));
const same = (a, b, msg) => assert.deepEqual(a, b, msg);

for (const [engine, type] of Object.entries({ chromium, firefox, webkit })) {
  const browser = await type.launch();
  try {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
    const page = await context.newPage(), errors = [], sent = [], deleted = [];
    let n = 0, mode = 'fail';
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.route('**/*', async (route) => {
      const url = new URL(route.request().url()), m = route.request().method();
      if (url.origin === 'https://challenges.cloudflare.com') return url.pathname === '/turnstile/v0/api.js' ? route.fulfill({ contentType: 'application/javascript', body: widget }) : route.abort();
      if (url.origin !== base.origin) return route.abort();
      if (url.pathname === '/api/catalogue') return route.fulfill({ status: 404, json: {} });
      if (url.pathname === '/api/uploads' && m === 'POST') return route.fulfill({ status: 201, json: { attachmentId: `00000000-0000-4000-8000-00000000000${++n}` } });
      if (url.pathname.startsWith('/api/uploads/') && m === 'DELETE') { deleted.push(url.pathname.split('/').pop()); return route.fulfill({ status: 204 }); }
      if (url.pathname === '/api/enquiries') { sent.push(route.request().postDataJSON()); return mode === 'fail' ? route.fulfill({ status: 503, json: { error: 'x' } }) : route.fulfill({ status: 201, json: { reference: receipt } }); }
      return route.continue();
    });
    const open = async () => { await page.goto(new URL('/enquiry/', base).href); await page.waitForFunction(() => !document.getElementById('btn-next').matches(':disabled')); };
    const addPhoto = async (count) => { await page.setInputFiles('#f-ph', { name: 'p.png', mimeType: 'image/png', buffer: picture }); await page.waitForFunction((c) => document.getElementById('ph-count').textContent === `${c} of 3 chosen`, count); };
    const state = async () => ({ fields: await read(page), uploads: await page.locator('[data-rm]').count(), site: await page.locator('[data-rm-site]').count(), count: await page.locator('#ph-count').textContent() });

    await open();
    for (const [sel, v] of Object.entries(values)) if (sel !== '#f-servings') await page.fill(sel, v);
    await page.selectOption('#f-size', '8 inch + 6 inch (two tier)');
    await page.selectOption('#f-serv', 'other'); await page.fill('#f-servings', values['#f-servings']);
    await page.selectOption('#f-flavour', 'Not sure yet');
    await page.locator('[data-kind="phone"]').click(); await page.fill('#f-contact', values['#f-contact']); await page.check('#f-ack');
    await page.locator('#f-ph').focus(); await page.waitForFunction(() => typeof window.syntheticUnlock === 'function'); await page.evaluate(() => window.syntheticUnlock());
    await addPhoto(1); await addPhoto(2);
    // The page shows the count first and saves the previews in the background. Leave only once both are saved; step 1 then proves they come back.
    const savedPreviews = () => page.evaluate(() => new Promise((ok) => { const r = indexedDB.open('cakeopedia-enquiry', 1); r.onupgradeneeded = () => r.transaction.abort(); r.onerror = () => ok(0); r.onsuccess = () => { const q = r.result.transaction('thumbs').objectStore('thumbs').count(); q.onsuccess = () => { r.result.close(); ok(q.result); }; }; }));
    for (const t0 = Date.now(); await savedPreviews() !== 2;) { assert.ok(Date.now() - t0 < 10_000, `${engine}: both previews are saved`); await page.waitForTimeout(50); }
    const original = await state();
    assert.equal(original.uploads, 2);
    same(original.fields['f-size'], '8 inch + 6 inch (two tier)'); assert.equal(original.fields['f-serv'], 'other');

    // 1) Inspiration round trip through the normal links: enquiry -> galleries -> pick one -> enquiry.
    await page.click('.c-browse'); await page.waitForURL('**/collections/');
    await page.goto(new URL('/collections/floral/', base).href);
    await page.locator('.gal-pick').first().click();
    await page.goto(new URL('/enquiry/', base).href); await page.waitForFunction(() => !document.getElementById('btn-next').matches(':disabled'));
    await page.waitForFunction(() => document.querySelectorAll('[data-rm] ~ *, [data-rm]').length >= 2);
    let back = await state();
    same(back.fields, original.fields, `${engine}: every field survives the inspiration round trip`);
    assert.equal(back.uploads, 2, 'both uploaded photos remain'); assert.equal(back.site, 1, 'the site pick is merged in'); assert.equal(back.count, '3 of 3 chosen');
    await page.waitForFunction(() => [...document.querySelectorAll('#photos .c-ph:not(.c-site) img')].length === 2, null, { timeout: 5000 }); // previews restored from the kept files

    // 2) Visiting again does not duplicate the pick.
    await page.goto(new URL('/collections/floral/', base).href); await page.goto(new URL('/enquiry/', base).href);
    await page.waitForFunction(() => !document.getElementById('btn-next').matches(':disabled'));
    assert.equal((await state()).site, 1);

    // 3) Back / Forward and reload.
    await page.goBack(); await page.goForward(); await page.waitForFunction(() => !document.getElementById('btn-next').matches(':disabled'));
    same((await state()).fields, original.fields, 'Back/Forward keeps the draft');
    await page.reload(); await page.waitForFunction(() => !document.getElementById('btn-next').matches(':disabled'));
    same((await state()).fields, original.fields, 'reload keeps the draft'); assert.equal((await state()).uploads, 2);

    // 4) A removed photo stays removed across navigation.
    await page.locator('[data-rm]').first().click(); await page.waitForFunction(() => document.querySelectorAll('[data-rm]').length === 1);
    assert.equal(deleted.length, 1);
    await page.goto(new URL('/collections/', base).href); await page.goto(new URL('/enquiry/', base).href);
    await page.waitForFunction(() => !document.getElementById('btn-next').matches(':disabled'));
    assert.equal((await state()).uploads, 1);

    // 5) A cleared field stays cleared (deliberate edit respected).
    await page.fill('#f-notes', ''); await page.goto(new URL('/saved/', base).href); await page.goto(new URL('/enquiry/', base).href);
    await page.waitForFunction(() => !document.getElementById('btn-next').matches(':disabled'));
    assert.equal(await page.inputValue('#f-notes'), '');

    // 6) A failed send keeps everything, including after a reload. The payload carries size, servings and the single remaining photo.
    await page.evaluate(() => window.syntheticUnlock?.()); await page.locator('#f-ph').focus(); await page.waitForFunction(() => typeof window.syntheticUnlock === 'function'); await page.evaluate(() => window.syntheticUnlock());
    const beforeFail = await state();
    await page.locator('#btn-next').click(); await page.locator('#sent-fail .c-errbox').waitFor();
    same((await state()).fields, beforeFail.fields, 'failed send keeps the draft');
    assert.equal(sent.length, 1); assert.equal(sent[0].size, '8 inch + 6 inch (two tier)'); assert.equal(sent[0].servings, 64); assert.equal(sent[0].attachmentIds.length, 1); assert.equal(sent[0].creationIds.length, 1);
    await page.reload(); await page.waitForFunction(() => !document.getElementById('btn-next').matches(':disabled'));
    same((await state()).fields, beforeFail.fields, 'draft survives a reload after a failed send');

    // 7) Success clears the draft: the next visit is blank.
    mode = 'ok'; await page.locator('#f-ph').focus(); await page.waitForFunction(() => typeof window.syntheticUnlock === 'function'); await page.evaluate(() => window.syntheticUnlock());
    await page.locator('#btn-next').click(); await page.waitForURL('**/enquiry-received/**');
    assert.equal(await page.evaluate(() => sessionStorage.getItem('cakeopedia-enquiry-draft')), null);
    await open(); assert.equal(await page.inputValue('#f-name'), ''); assert.equal((await state()).uploads, 0);

    // 8) Explicit reset clears the draft.
    await page.fill('#f-name', 'Temp'); await page.selectOption('#f-size', 'Not sure — please advise');
    await page.locator('#btn-reset').click(); await page.locator('#btn-reset').click();
    assert.equal(await page.inputValue('#f-name'), ''); assert.equal(await page.inputValue('#f-size'), '');
    await page.reload(); await page.waitForFunction(() => !document.getElementById('btn-next').matches(':disabled'));
    assert.equal(await page.inputValue('#f-name'), '');

    // 8b) Preview retention: expired or timestamp-less previews are swept on load; a fresh preview from another tab survives this tab's reset.
    await page.evaluate(() => new Promise((ok) => { const r = indexedDB.open('cakeopedia-enquiry', 1); r.onsuccess = () => { const tx = r.result.transaction('thumbs', 'readwrite'), st = tx.objectStore('thumbs'), b = new ArrayBuffer(4);
      st.put({ type: 'image/jpeg', bytes: b, at: Date.now() - 3 * 3600_000 }, 'old'); st.put({ type: 'image/jpeg', bytes: b }, 'legacy'); st.put({ type: 'image/jpeg', bytes: b, at: Date.now() }, 'other-tab'); tx.oncomplete = () => { r.result.close(); ok(); }; }; }));
    const keys = () => page.evaluate(() => new Promise((ok) => { const r = indexedDB.open('cakeopedia-enquiry', 1); r.onsuccess = () => { const q = r.result.transaction('thumbs').objectStore('thumbs').getAllKeys(); q.onsuccess = () => { r.result.close(); ok(q.result.sort()); }; }; }));
    await page.reload(); await page.waitForFunction(() => !document.getElementById('btn-next').matches(':disabled')); await page.waitForTimeout(500);
    { const k = await keys(); assert.ok(!k.includes('old') && !k.includes('legacy') && k.includes('other-tab'), `${engine}: expired and legacy previews swept, fresh one kept: ${k}`); }
    await page.locator('#btn-reset').click(); await page.locator('#btn-reset').click(); await page.waitForTimeout(500);
    assert.ok((await keys()).includes('other-tab'), `${engine}: reset does not wipe another tab's preview`);

    // 9) Unavailable storage must not break the form.
    const ctx2 = await browser.newContext(); const p2 = await ctx2.newPage(); const e2 = [];
    p2.on('pageerror', (e) => e2.push(String(e)));
    await p2.addInitScript(() => { Object.defineProperty(window, 'sessionStorage', { get() { throw new Error('blocked'); } }); });
    await p2.route('**/*', (r) => (new URL(r.request().url()).origin === base.origin ? r.continue() : r.abort()));
    await p2.goto(new URL('/enquiry/', base).href); await p2.waitForFunction(() => !document.getElementById('btn-next').matches(':disabled'));
    await p2.fill('#f-name', 'No storage'); assert.equal(await p2.inputValue('#f-name'), 'No storage'); assert.deepEqual(e2, []); await ctx2.close();

    assert.deepEqual(errors, []);
    console.log(`PASS ${engine} enquiry draft: round trip, duplicates, Back/Forward, reload, removal, cleared field, failed send, success, reset, blocked storage`);
    await context.close();
  } finally { await browser.close(); }
}
