// Real-browser regression check on installed Edge (set BROWSER_CHANNEL=chrome in CI) (viewport emulation, not a physical device).
// Needs the local stack running first: `npm run dev:api` and `npm run dev` (uses local D1 with test data only).
// Usage: node scripts/browser-check.mjs [outDir]   -> exits non-zero on any failed check.
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { chromium, devices } from 'playwright-core';
const axePath = createRequire(import.meta.url).resolve('axe-core/axe.min.js');

const BASE = process.env.BASE ?? 'http://127.0.0.1:4321', out = process.argv[2] ?? 'browser-check-out';
mkdirSync(out, { recursive: true });
// CI has no photos (original and processed media are kept out of Git), so it sets SKIP_IMAGE_CHECK=1; local runs stay strict.
const SKIP_IMAGES = process.env.SKIP_IMAGE_CHECK === '1';
if (SKIP_IMAGES) console.log('NOTE broken-image check skipped (SKIP_IMAGE_CHECK=1)');
const failures = [];
const check = (ok, msg) => { console.log(`${ok ? 'PASS' : 'FAIL'} ${msg}`); if (!ok) failures.push(msg); };

const axeScan = async (page, label) => { // automated accessibility rules (axe-core, WCAG A/AA tags); every violation fails the check
  await page.addScriptTag({ path: axePath });
  // Scan from the top: axe's target-size rule fails any target partly under a sticky bar, so the result would otherwise depend on where the last click left the scroll.
  await page.evaluate(() => window.scrollTo(0, 0));
  const v = await page.evaluate(async () => (await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] } })).violations.map((x) => `${x.id} (${x.impact}) x${x.nodes.length}: ${x.nodes[0].target.join(' ')}`));
  check(v.length === 0, `${label} axe: ${v.length ? v.join(' | ') : 'no WCAG A/AA violations'}`);
};
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL ?? 'msedge' });
try {
  // 1. Public pages: no horizontal overflow, no broken images, at real phone widths.
  for (const width of [320, 390, 430]) {
    const ctx = await browser.newContext({ ...devices['Pixel 7'], viewport: { width, height: 844 } });
    const page = await ctx.newPage();
    for (const path of ['/', '/creations/', '/story/', '/enquiry/', '/collections/floral/', '/menu/', '/faq/', '/size-guide/', '/cake-care/']) {
      // 'load', not 'networkidle': the dev build mounts the real Turnstile widget, which keeps a connection open
      await page.goto(BASE + path, { waitUntil: 'load' });
      const scrollAll = () => page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 600) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 40)); } });
      await scrollAll().catch(async () => { await page.waitForLoadState('load'); await scrollAll(); }); // a fresh dev server can reload once while it optimises dependencies
      const m = await page.evaluate(() => ({ over: document.documentElement.scrollWidth - innerWidth, vw: innerWidth, broken: [...document.images].filter((i) => i.complete && i.naturalWidth === 0).length }));
      check(m.vw === width && m.over <= 0 && (m.broken === 0 || SKIP_IMAGES), `${path} @${width}: viewport ${m.vw}, overflow ${m.over}px, broken images ${m.broken}`);
      if (width === 390 && path === '/') await page.screenshot({ path: `${out}/home-390.png` });
      if (width === 390) await axeScan(page, path);
      if (width === 390 && path === '/') { // jumping straight to the end (End key, anchor) must not strand any reveal-on-scroll block hidden
        const jump = await ctx.newPage(); await jump.goto(BASE + path, { waitUntil: 'load' });
        await jump.evaluate(() => scrollTo(0, document.documentElement.scrollHeight)); await jump.waitForTimeout(900);
        const hidden = await jump.evaluate(() => document.querySelectorAll('.reveal:not(.in)').length);
        check(hidden === 0, `/ after jumping to the bottom no content stays hidden (${hidden} hidden)`);
        await jump.close();
      }
    }
    await ctx.close();
  }

  // 1b. Keyboard only (no mouse) + reduced motion, on a desktop-width page.
  {
    const kctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
    const kp = await kctx.newPage();
    const kerrs = []; kp.on('pageerror', (e) => kerrs.push(String(e)));
    const focusInfo = () => kp.evaluate(async () => {
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); // let the 1-frame reduced-motion transition settle
      const e = document.activeElement; if (!e || e === document.body) return null;
      const again = window.__last === e; window.__last = e; // native video/date controls take several Tab stops inside one element
      const s = getComputedStyle(e), r = e.getBoundingClientRect();
      return { again, tag: e.tagName, id: e.id, cls: e.className, text: (e.textContent || '').trim().slice(0, 30), ring: !!e.closest('#bot4') /* third-party Turnstile draws its own focus UI */ || (s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0), onscreen: r.bottom > 0 && r.right > 0 && r.top < innerHeight && r.left < innerWidth && r.width > 0 };
    });
    for (const path of ['/', '/creations/', '/story/', '/enquiry/', '/collections/floral/', '/menu/', '/faq/', '/size-guide/', '/cake-care/']) {
      await kp.goto(BASE + path, { waitUntil: 'load' });
      await kp.keyboard.press('Tab');
      const first = await focusInfo();
      check(!!first && /skip/.test(String(first.cls)) && first.onscreen && first.ring, `${path} first Tab lands on a visible skip link ${JSON.stringify(first)}`);
      await kp.keyboard.press('Enter');
      check(await kp.evaluate(() => location.hash === '#main'), `${path} skip link jumps to #main`);
      // Walk the whole tab order: every stop shows a focus ring and is on screen; focus must leave the page (no trap).
      await kp.goto(BASE + path, { waitUntil: 'load' });
      const bad = []; let stops = 0, left = false;
      for (let i = 0; i < 120; i++) {
        await kp.keyboard.press('Tab'); const f = await focusInfo();
        if (!f) { left = true; break; }
        if (f.again) continue; stops++; if (!f.ring) bad.push(`${f.tag}#${f.id}"${f.text}" no ring`);
      }
      check(left && stops > 3, `${path} tab order ends (no trap) after ${stops} stops`);
      check(bad.length === 0, `${path} every tab stop has a focus ring${bad.length ? ': ' + bad.slice(0, 3).join('; ') : ''}`);
      // Reduced motion: nothing hidden waiting for scroll, nothing animating, no card zoom.
      const rm = await kp.evaluate(() => ({
        hidden: [...document.querySelectorAll('.reveal')].filter((e) => getComputedStyle(e).opacity !== '1').length,
        running: document.getAnimations().filter((a) => a.playState === 'running' && !(a.effect?.getComputedTiming().iterations === 1 && a.effect.getComputedTiming().duration < 50)).length,
        autoplay: [...document.querySelectorAll('video')].filter((v) => !v.paused).length,
        smooth: getComputedStyle(document.documentElement).scrollBehavior === 'smooth',
      }));
      check(rm.hidden === 0 && rm.running === 0 && rm.autoplay === 0 && !rm.smooth, `${path} reduced motion: hidden ${rm.hidden}, running animations ${rm.running}, playing videos ${rm.autoplay}, smooth scroll ${rm.smooth}`);
    }
    // Enquiry form by keyboard: Enter on the submit button with a blank form shows errors and moves focus to them.
    await kp.goto(BASE + '/enquiry/', { waitUntil: 'load' });
    const submit = kp.locator('#btn-next');
    await submit.focus(); await kp.keyboard.press('Enter');
    await kp.waitForTimeout(400);
    const fe = await kp.evaluate(() => ({ invalid: [...document.querySelectorAll('[data-err]')].filter((e) => e.textContent.trim()).length + document.querySelectorAll('[aria-invalid="true"]').length, focusOnField: !!document.activeElement?.matches('input,select,textarea,[aria-invalid="true"],.err,[role="alert"],[tabindex="-1"]') }));
    check(fe.invalid > 0 && fe.focusOnField, `enquiry blank submit by keyboard: ${fe.invalid} invalid fields flagged, focus moved to a field/error`);
    check(await kp.evaluate(() => ['servings', 'theme', 'contact'].every((key) => {
      const tokens = document.getElementById('f-' + key).getAttribute('aria-describedby')?.split(/\s+/) ?? [];
      const hint = key === 'servings' ? 'serv-h' : key + '-h';
      return tokens.includes(hint) && tokens.includes('err-' + key);
    })), 'validation retains field hints alongside error descriptions');
    await kp.fill('#f-servings', '24');
    check(await kp.locator('#f-servings').getAttribute('aria-describedby') === 'serv-h', 'clearing the error preserves the serving-size hint');
    check(kerrs.length === 0, 'no uncaught page errors in keyboard pass ' + kerrs.join(' | '));
    await kctx.close();
  }

  // 1c. Enquiry with two pictures at 390px: the first upload carries the security token, the second rides the upload session,
  // and the final submit (after the widget resets) succeeds. Needs Cloudflare's test widget from the internet: skipped with a note if it never yields a token.
  {
    const sharp = (await import('sharp')).default;
    const pic = (c) => sharp({ create: { width: 600, height: 800, channels: 3, background: c } }).png().toBuffer();
    const fctx = await browser.newContext({ ...devices['Pixel 7'], viewport: { width: 390, height: 844 } });
    const fp = await fctx.newPage();
    const uploads = []; fp.on('request', (r) => { if (r.method() === 'POST' && new URL(r.url()).pathname === '/api/uploads') uploads.push(!!r.headers()['x-bot-token']); });
    await fp.goto(BASE + '/enquiry/', { waitUntil: 'load' });
    const next = fp.locator('#btn-next');
    // One simple form: no cake picker. Fill the details first (the first touch also starts the security widget).
    await fp.fill('#f-date', new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10)); await fp.fill('#f-servings', '24'); await fp.selectOption('#f-flavour', 'Not sure yet'); await fp.fill('#f-theme', 'Pink floral browser check');
    await fp.waitForTimeout(5000); // let the security widget finish its challenge
    const first = fp.waitForResponse((r) => new URL(r.url()).pathname === '/api/uploads', { timeout: 15000 });
    await fp.setInputFiles('#f-ph', { name: 'one.png', mimeType: 'image/png', buffer: await pic('#e8a0b4') });
    const r1 = await first.catch(() => null);
    if (!r1 || r1.status() === 403) console.log('SKIP enquiry with pictures: the test widget did not produce a token');
    else {
      check(r1.status() === 201 && uploads[0] === true, `first picture accepted (${r1.status()}) with the security token`);
      await fp.waitForFunction(() => document.getElementById('ph-count')?.textContent === '1 of 3 added' && !document.getElementById('f-ph').disabled);
      const second = fp.waitForResponse((r) => new URL(r.url()).pathname === '/api/uploads', { timeout: 15000 });
      await fp.setInputFiles('#f-ph', { name: 'two.png', mimeType: 'image/png', buffer: await pic('#91ae8f') });
      const r2 = await second.catch(() => null);
      check(r2?.status() === 201 && uploads[1] === false, `second picture accepted (${r2?.status()}) without a new token`);
      await fp.fill('#f-name', 'Browser Form'); await fp.fill('#f-contact', 'browser.form@example.com'); await fp.check('#f-ack');
      await fp.waitForTimeout(5000); // fresh token after the widget reset
      await next.click();
      await fp.waitForURL('**/enquiry-received/**', { timeout: 20000 }).then(() => check(true, 'enquiry with two pictures submits and reaches the thank-you page'), () => check(false, 'enquiry with two pictures submits: still on ' + fp.url()));
    }
    await fctx.close();
  }

  // Deterministic UI race regression. Stub the external widget and hold the upload response;
  // the real local Worker flow above remains separate. No customer data or real notification.
  {
    const c = await browser.newContext({ ...devices['Pixel 7'], viewport: { width: 390, height: 844 } });
    const p = await c.newPage();
    const picture = (await import('sharp')).default;
    let releaseUpload;
    const held = new Promise((resolve) => { releaseUpload = resolve; });
    const attachmentId = '89ac434f-763c-4568-9db1-7ffba3c6dbf4';
    const submitted = [];
    await p.route('https://challenges.cloudflare.com/turnstile/v0/api.js?*', (route) => route.fulfill({
      contentType: 'application/javascript',
      body: "window.turnstile={render(el,o){this.o=o;queueMicrotask(()=>o.callback('synthetic-ui-token'));return 'test-widget'},reset(){queueMicrotask(()=>this.o?.callback('synthetic-ui-token'))},remove(){}}",
    }));
    await p.route('**/api/uploads', async (route) => {
      await held;
      await route.fulfill({ status: 201, json: { attachmentId } });
    });
    await p.route('**/api/enquiries', async (route) => {
      submitted.push(route.request().postDataJSON());
      await route.fulfill({ status: 503, json: { error: 'receipt_unconfirmed' } });
    });
    try {
      await p.goto(BASE + '/enquiry/', { waitUntil: 'load' });
      await p.fill('#f-date', '2099-01-15'); await p.fill('#f-servings', '24');
      await p.selectOption('#f-flavour', 'Not sure yet'); await p.fill('#f-theme', 'Synthetic upload race');
      await p.fill('#f-name', 'Synthetic Test'); await p.fill('#f-contact', 'test@example.invalid'); await p.check('#f-ack');
      await p.waitForFunction(() => !!window.turnstile);
      const started = p.waitForRequest((r) => new URL(r.url()).pathname === '/api/uploads');
      await p.setInputFiles('#f-ph', { name: 'synthetic.png', mimeType: 'image/png', buffer: await picture({ create: { width: 100, height: 100, channels: 3, background: '#91ae8f' } }).png().toBuffer() });
      await started;
      await p.locator('#btn-next').evaluate((e) => e.click());
      await p.waitForTimeout(200);
      check(submitted.length === 0, 'enquiry cannot submit before selected photo finishes uploading');
      check(await p.locator('#f-ph').isDisabled(), 'file input cannot start a second concurrent photo operation');
      releaseUpload();
      await p.waitForFunction(() => document.getElementById('ph-count')?.textContent === '1 of 3 added');
      await p.locator('#btn-next').evaluate((e) => e.click());
      await p.waitForTimeout(300);
      check(submitted.length === 1 && submitted[0].attachmentIds?.[0] === attachmentId, 'enquiry submits once with the completed attachment');
    } finally { releaseUpload(); await c.close(); }
  }

  // Studio media: use real approved tracked MP4 files. No simulated playback.
  for (const policy of ['normal', 'reduced', 'save-data']) {
    const c = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: policy === 'reduced' ? 'reduce' : 'no-preference' });
    if (policy === 'save-data') await c.addInitScript(() => Object.defineProperty(navigator, 'connection', { configurable: true, value: { saveData: true } }));
    const p = await c.newPage(), requests = [];
    p.on('request', r => { if (/\/atelier\/video\/[^/]+\.mp4$/.test(new URL(r.url()).pathname)) requests.push(new URL(r.url()).pathname); });
    try {
      await p.goto(BASE + '/', { waitUntil: 'load' });
      const video = p.locator('#studio-video'), play = p.locator('#studio-play');
      await video.waitFor();
      check(requests.length === 0 && await video.getAttribute('src') === null, 'studio ' + policy + ': no off-screen MP4 request or source');
      await video.scrollIntoViewIfNeeded();
      if (policy === 'normal') {
        await p.waitForFunction(() => { const v = document.getElementById('studio-video'); return !v.paused && v.currentTime > 0; }, null, { timeout: 12000 });
        check(requests.length > 0, 'studio normal: visible clip starts automatically');
      } else {
        await p.waitForTimeout(500);
        check(requests.length === 0 && await video.evaluate(v => v.paused), 'studio ' + policy + ': no video transfer on scroll');
        await play.click();
        await p.waitForFunction(() => { const v = document.getElementById('studio-video'); return !v.paused && v.currentTime > 0; }, null, { timeout: 12000 });
        check(requests.length > 0, 'studio ' + policy + ': explicit play works');
      }
      await play.click();
      await p.waitForFunction(() => document.getElementById('studio-video').paused);
      await p.evaluate(() => scrollTo({top:0,behavior:'instant'}));
      await p.waitForFunction(() => document.getElementById('studio-video').getBoundingClientRect().top >= innerHeight);
      await video.scrollIntoViewIfNeeded();
      await p.waitForTimeout(500);
      check(await video.evaluate(v => v.paused), 'studio ' + policy + ': explicit pause survives re-entry');
      const before = requests.length;
      await p.locator('[data-clip="1"]').click();
      await p.waitForTimeout(500);
      check(await video.evaluate(v => v.paused) && requests.length === before && await video.getAttribute('src') === null, 'studio ' + policy + ': paused clip selection does not transfer video');
      await play.click();
      await p.waitForFunction(() => { const v = document.getElementById('studio-video'); return !v.paused && v.currentSrc.includes('heorshe-loop.mp4') && v.currentTime > 0; }, null, { timeout: 12000 });
      check(await play.getAttribute('aria-label') === 'Pause video', 'studio ' + policy + ': selected clip plays with correct accessible control');
    } catch (e) { check(false, 'studio ' + policy + ': ' + e.message); }
    finally { await c.close(); }
  }

  // Gallery history and moodboard: all interactions remain local, no enquiry submission.
  {
    const c = await browser.newContext({ viewport: {width:390,height:844}, reducedMotion:'reduce' });
    const p = await c.newPage();
    try {
      await p.goto(BASE + '/story/');
      await p.goto(BASE + '/collections/#cake-blush-gold');
      await p.locator('#detail[open]').waitFor();
      await p.locator('#detail-next').click();
      check(new URL(p.url()).hash === '#cake-blush-roses', 'deep-linked gallery can page through designs');
      await p.locator('#detail-close').click();
      await p.locator('#detail[open]').waitFor({state:'hidden'});
      check(new URL(p.url()).pathname === '/collections/' && !new URL(p.url()).hash, 'closing a paged deep link stays on the collection');
      if(new URL(p.url()).pathname !== '/collections/') await p.goto(BASE+'/collections/');
      const card=p.locator('[data-open="blush-gold"]');
      await card.focus();await p.keyboard.press('Enter');await p.locator('#detail[open]').waitFor();
      await p.locator('#detail-next').click();
      await p.keyboard.press('Escape');await p.locator('#detail[open]').waitFor({state:'hidden'});
      check(await card.evaluate(e=>e===document.activeElement), 'normal gallery close restores opener focus');
      await p.goForward();await p.locator('#detail[open]').waitFor();
      check(await p.locator('#detail-title').textContent()==='Blush roses', 'forward restores the paged gallery state');
      await p.goBack();await p.locator('#detail[open]').waitFor({state:'hidden'});
      const saved=await c.newPage();
      await saved.goto(BASE+'/saved/');
      await p.bringToFront();
      const heart=p.locator('[data-heart="blush-gold"]');
      await heart.click();
      await saved.locator('[data-card="blush-gold"]:not([hidden])').waitFor({timeout:5000}).then(()=>check(true,'moodboard reflects a save from another tab'),()=>check(false,'moodboard reflects a save from another tab'));
      await heart.click();
      await saved.locator('#saved-empty:not([hidden])').waitFor({timeout:5000}).then(()=>check(true,'moodboard reflects removal from another tab'),()=>check(false,'moodboard reflects removal from another tab'));
      await saved.close();
    } catch(e) {check(false,'gallery journey: '+e.message);}
    finally {await c.close();}
  }

  // 2. Owner journey at 390px: prices, enquiries and calendar.
  const ctx = await browser.newContext({ ...devices['Pixel 7'], viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(BASE + '/admin/', { waitUntil: 'networkidle' });
  // Prices journey: the draft is private, a bad price is refused, a saved draft can be published, and the page stays within the viewport.
  await page.locator('#inbox').waitFor();
  if (!(await page.locator('#inbox ul button.row').count())) { // a fresh database has no enquiries: add one test enquiry so the detail checks run
    await page.evaluate(() => fetch('/admin/api/enquiries', { method: 'POST', headers: { 'X-Cakeopedia-Admin': '1', 'Content-Type': 'application/json' }, body: JSON.stringify({ name: 'Browser Check', contact: { kind: 'instagram', value: '@browser.check' }, dateUndecided: true, notes: 'Test data' }) }));
    await page.reload({ waitUntil: 'networkidle' }); await page.locator('#inbox ul button.row').first().waitFor({ timeout: 8000 });
  }
  await axeScan(page, '/admin/ enquiries');
  check(await page.locator('#inbox .today h2').innerText().then((t) => t === 'Today', () => false) && (await page.locator('#inbox .today button.row').count()) >= 1, 'the owner Today panel lists what needs attention (new enquiries) and is reachable by keyboard');
  await page.getByRole('button', { name: 'Prices', exact: true }).click();
  await page.locator('#prices input').first().waitFor({ timeout: 8000 });
  await axeScan(page, '/admin/ prices');
  check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Prices tab has no horizontal overflow at 390');
  const first = page.locator('#prices input').first();
  await first.fill('abc'); await page.getByRole('button', { name: 'Save draft' }).click();
  await page.getByText('dollars and cents').waitFor({ timeout: 5000 }).then(() => check(true, 'an invalid price is refused with a plain message'), () => check(false, 'an invalid price is refused with a plain message'));
  const flavourBox = page.getByRole('checkbox').first(); await flavourBox.uncheck();
  await first.fill('136.00'); await page.getByRole('button', { name: 'Save draft' }).click();
  await page.waitForFunction(() => [...document.querySelectorAll('#prices button')].find((b) => b.textContent.includes('Publish'))?.disabled === false, null, { timeout: 8000 }).then(() => check(true, 'a saved draft can be published'), () => check(false, 'a saved draft can be published'));
  check(!(await page.getByRole('checkbox').first().isChecked()), 'a paused flavour stays paused after saving the draft');
  await page.getByRole('button', { name: 'Publish to the website' }).click();
  await page.locator('#prices [role=status]').first().waitFor({ timeout: 8000 }).then(() => check(true, 'publishing confirms with a status message'), () => check(false, 'publishing confirms with a status message'));
  // The local rebuild hook always fails: the owner must see that the website update did not start, and can retry from a visible button.
  const retry = page.getByRole('button', { name: 'Try the website update again' });
  await retry.waitFor({ timeout: 8000 }).then(() => check(true, 'a failed website update shows a retry button'), () => check(false, 'a failed website update shows a retry button'));
  await axeScan(page, '/admin/ prices (retry banner)');
  await retry.click();
  await page.locator('#prices [role=status]').filter({ hasText: /could not be started/ }).first().waitFor({ timeout: 8000 }).then(() => check(true, 'retrying while the hook still fails says so honestly and keeps the button'), () => check(false, 'retry failure message'));
  check(await page.getByRole('button', { name: 'Try the website update again' }).count() === 1, 'retry button stays available after a failed retry');
  await page.getByRole('checkbox').first().check(); await page.getByRole('button', { name: 'Save draft' }).click(); await page.waitForTimeout(500); // leave the local draft with every flavour on offer
  // Owner Enquiries and Calendar by keyboard: re-rendering must not drop focus to the top of the page.
  const kept = (id) => page.evaluate((i) => document.getElementById(i).contains(document.activeElement), id);
  await page.getByRole('button', { name: 'Enquiries', exact: true }).click();
  await page.getByRole('button', { name: 'new', exact: true }).focus(); await page.keyboard.press('Enter'); await page.waitForTimeout(600);
  check(await kept('inbox'), 'focus stays in Enquiries after using a status filter by keyboard');
  const row = page.locator('#inbox ul button.row').first();
  if (await row.count()) {
    await row.focus(); await page.keyboard.press('Enter'); await page.locator('#detail').getByRole('heading', { level: 2 }).waitFor();
    check(await kept('detail'), 'focus moves into the enquiry detail when opened by keyboard');
    await axeScan(page, '/admin/ enquiry detail');
    await page.getByRole('button', { name: 'Update status' }).focus(); await page.keyboard.press('Enter'); await page.waitForTimeout(800);
    check(await kept('detail'), 'focus stays in the enquiry detail after Update status by keyboard');
    await page.getByRole('button', { name: /All enquiries/ }).click();
  } else console.log('SKIP enquiry detail keyboard check: no enquiries in local data');
  // Messages panel (email contact): draft from a template, edit, and a refused send while sending is switched off (local stack has no mail transport).
  await page.evaluate(() => fetch('/admin/api/enquiries', { method: 'POST', headers: { 'X-Cakeopedia-Admin': '1', 'Content-Type': 'application/json' }, body: JSON.stringify({ name: 'Message Check', contact: { kind: 'email', value: 'message.check@example.invalid' }, dateUndecided: true, notes: 'Test data' }) }));
  await page.reload({ waitUntil: 'networkidle' });
  const mrow = page.locator('#inbox ul button.row', { hasText: 'Message Check' }).first();
  if (await mrow.count()) {
    await mrow.click(); await page.locator('#detail').getByRole('heading', { name: 'Message the customer' }).waitFor({ timeout: 8000 });
    await axeScan(page, '/admin/ enquiry detail with Messages panel');
    await page.getByRole('button', { name: 'Prepare draft' }).click();
    await page.waitForFunction(() => /Your Cakeopedia enquiry/.test(document.querySelector('#detail input[maxlength="200"]')?.value ?? ''), null, { timeout: 8000 }).then(() => check(true, 'Messages: a draft is prepared from the template'), () => check(false, 'Messages: a draft is prepared from the template'));
    check((await page.locator('#detail textarea[maxlength="8000"]').inputValue()).startsWith('Hi Message,'), 'Messages: the draft greets the customer by first name and is editable text');
    await page.getByRole('button', { name: 'Send message' }).click();
    await page.getByText('Sending is switched off.').first().waitFor({ timeout: 8000 }).then(() => check(true, 'Messages: sending is refused with a plain message while switched off'), () => check(false, 'Messages: sending is refused with a plain message while switched off'));
    check(await page.getByText('You can still prepare a draft.').isVisible(), 'Messages: the panel says plainly that sending is switched off');
    check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Messages panel has no horizontal overflow at 390');
    await page.getByRole('button', { name: /All enquiries/ }).click();
  } else check(false, 'Messages: test enquiry with an email contact was created');
  await page.getByRole('button', { name: 'Calendar', exact: true }).click();
  const day = page.locator('#calendar ul button.chip').first(); await day.waitFor();
  await axeScan(page, '/admin/ calendar');
  await day.focus(); await page.keyboard.press('Enter'); await page.waitForTimeout(600);
  check(await kept('calendar'), 'focus stays in Calendar after toggling a day by keyboard');
  await page.keyboard.press('Enter'); await page.waitForTimeout(600); // toggle it back so test data stays clean
  check(errors.length === 0, 'no uncaught page errors in owner journey ' + errors.join(' | '));
  await ctx.close();
} finally { await browser.close(); }
if (failures.length) { console.error(`\n${failures.length} check(s) failed`); process.exit(1); }
