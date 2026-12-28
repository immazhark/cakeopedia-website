// Authenticated smoke test of the STAGING Worker with synthetic data only. Cloudflare Access is NOT bypassed: a visible Edge window opens and a
// human logs in once (email code). Default: closed staging. Open/positive staging writes require explicit authorization.
// Usage: node scripts/staging-smoke.mjs [outDir] (MODE=closed default; MODE=open CONFIRM_STAGING_WRITES=1 CONFIRM_NOTIFICATIONS_OFF=1 only after operator verifies notifications are off;
// add MANUAL=1 to send the form by hand from a normal browser).
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium, devices } from 'playwright-core';
import sharp from 'sharp';
import { settleAuditImages } from './media-audit-images.mjs';

import { smokeOptions, assertSmokeHealth, assertSmokeMailStatus, assertSmokeMailDraft, OWNER_MAILBOX } from './staging-smoke-options.mjs';
const options = smokeOptions(process.env);
const BASE = options.base, out = process.argv[2] ?? 'staging-smoke-out';
mkdirSync(out, { recursive: true });
const failures = [];
const check = (ok, msg) => { console.log(`${ok ? 'PASS' : 'FAIL'} ${msg}`); if (!ok) failures.push(msg); };
const profile = join(process.env.LOCALAPPDATA ?? '.', 'cakeopedia-smoke-profile');
const ctx = await chromium.launchPersistentContext(profile, { channel: 'msedge', headless: false, ...devices['Pixel 7'], viewport: { width: 390, height: 844 } });
const page = ctx.pages()[0] ?? await ctx.newPage();
const api = (path, opts = {}) => page.evaluate(async ([base, p, o]) => { if (location.origin !== base || !p.startsWith('/') || p.startsWith('//')) throw Error('Unexpected smoke request origin'); const r = await fetch(p, { ...o, redirect: 'error' }); let body = null; try { body = await r.json(); } catch { /* not JSON */ } return { status: r.status, body }; }, [BASE, path, opts]);
const admin = (path, method = 'GET', body) => api(path, { method, headers: { 'X-Cakeopedia-Admin': '1', 'Content-Type': 'application/json' }, ...(body ? { body: JSON.stringify(body) } : {}) });
const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
try {
  // 0. Human login (Access). Wait up to 10 minutes.
  await page.goto(BASE + (options.staging ? '/' : '/admin/'), { waitUntil: 'load' });
  console.log('>>> Please log in to Cloudflare Access in the Edge window that opened (email code). Waiting up to 10 minutes...');
  const t0 = Date.now(); let health = null;
  while (Date.now() - t0 < 600_000) {
    if (new URL(page.url()).origin === BASE) { health = await api('/health').catch(() => null); if (health?.status === 200) break; }
    await page.waitForTimeout(2000);
  }
  check(health?.status === 200, 'logged in through Cloudflare Access (human)');
  if (health?.status !== 200) throw new Error('not logged in');
  assertSmokeHealth(options, health.body);
  if (options.mode === 'closed') { // intake shut: owner area, catalogue and rejection of public writes (run with LIVE_ENABLED=0, ADMIN_ENABLED=1)
    check(health.body?.intakeEnabled === false && health.body?.adminEnabled === true, 'health: intake closed, admin open');
    if (options.staging) {
      for (const path of ['/', '/menu/', '/enquiry/', '/size-guide/', '/cake-care/', '/how-it-works/', '/collections/']) {
        const res = await page.goto(BASE + path, { waitUntil: 'load' });
        await page.evaluate(settleAuditImages);
        const m = await page.evaluate(async () => {
          await document.fonts.ready;
          return { over: document.documentElement.scrollWidth - innerWidth, broken: [...document.images].filter(i => !i.complete || i.naturalWidth === 0).length, robots: document.querySelector('meta[name=robots]')?.content ?? '', forms: document.querySelectorAll('form, input[type=file]').length };
        });
        check(res?.status() === 200 && new URL(page.url()).origin === BASE && m.over <= 0 && m.broken === 0, path + ': protected closed page, no overflow or missing images');
        check(/noindex/.test(m.robots) || /noindex/.test(res?.headers()['x-robots-tag'] ?? ''), path + ': noindex');
        if (path === '/enquiry/') check(m.forms === 0, 'closed staging has no enquiry form or file input');
        await page.screenshot({ path: join(out, 'closed-' + (path === '/' ? 'home' : path.replaceAll('/', '')) + '-390.png'), fullPage: true });
      }
      if (failures.length) throw Error('closed staging page checks failed');
    }
    const list = await admin('/admin/api/enquiries'); check(list.status === 200, `owner list works while intake is closed (${list.status})`);
    const noHeader = await api('/admin/api/orders', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }); check(noHeader.status === 403, `owner write without the admin header and origin is refused (${noHeader.status})`);
    const pub = await api('/api/enquiries', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }); check(pub.status === 503, `public enquiry refused (${pub.status})`);
    const up = await api('/api/uploads', { method: 'POST' }); check(up.status === 503, `public upload refused (${up.status})`);
    const cat = await api('/api/catalogue'); check((cat.status === 200 && !JSON.stringify(cat.body).includes('draft')) || (cat.status === 404 && cat.body?.error === 'not_published'), `public catalogue serves only a published snapshot (${cat.status})`);
    const hl = await admin('/admin/api/health'); check(hl.status === 200 && hl.body?.missingTables?.length === 0, `owner health: all tables present (${hl.status}, missing ${hl.body?.missingTables?.length})`);
    const er = await admin('/admin/api/erasures'); check(er.status === 200 && typeof er.body?.count === 'number' && er.body.items.every((i) => Object.keys(i).sort().join() === 'erasedAt,reference,source'), `erasure ledger endpoint answers with references only (${er.body?.count} entries)`);
    const t = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Chicago' }), t14 = new Date(Date.parse(t + 'T12:00:00Z') + 14 * 86400000).toISOString().slice(0, 10);
    const at = await admin(`/admin/api/attention?from=${t}&to=${t14}`); check(at.status === 200 && typeof at.body?.newCount === 'number' && Array.isArray(at.body.balances), 'owner attention endpoint answers on the real database');
    const st = await admin('/admin/api/health/storage'); check(st.status === 200 && st.body?.ok === true, `private bucket and uploads table agree (${st.status})`);
    if (failures.length) throw Error('closed capability checks failed');
    if (options.publish) { // publishes the UNCHANGED seed catalogue (same confirmed prices) to staging to prove migration 0020 and rebuild tracking against real D1
      const g = await admin('/admin/api/catalogue'); const rev = g.body?.draft?.revision ?? 0;
      const saved = await admin('/admin/api/catalogue', 'PUT', { expectedRevision: rev, catalogue: g.body.draft.catalogue }); check(saved.status === 200, `draft saved (${saved.status})`);
      const first = await admin('/admin/api/catalogue/publish', 'POST', { expectedRevision: saved.body?.revision }); check(first.status === 200 && first.body?.rebuild === 'not_configured', `publish ok, rebuild reported honestly (${first.status} ${first.body?.rebuild})`);
      const replay = await admin('/admin/api/catalogue/publish', 'POST', { expectedRevision: saved.body?.revision }); check(replay.body?.replay === true && replay.body?.version === first.body?.version, 'retried publish is a replay, same version');
      const after = await admin('/admin/api/catalogue'); check(after.body?.published?.rebuild?.status === 'not_configured' && after.body.published.rebuild.attempts === 1, 'owner view carries the stored rebuild state');
      const retry = await admin('/admin/api/catalogue/rebuild', 'POST', {}); check(retry.status === 200 && retry.body?.version === first.body?.version, `rebuild retry endpoint works (${retry.status})`);
      const pubc = await api('/api/catalogue', { cache: 'no-store' }); check(pubc.status === 200 && pubc.body?.version === first.body?.version, 'public catalogue now serves the published snapshot');
      // Gallery: one synthetic photo through draft, publish, unpublish, replace (recovery to draft), corrupt replace, republish and delete.
      const png = async (w) => (await sharp({ create: { width: w, height: 1, channels: 3, background: { r: 200, g: 120, b: 90 } } }).png().toBuffer()).toString('base64');
      const bytes = (p, method, b64) => page.evaluate(async ([base, p, m, b]) => { if (location.origin !== base || !p.startsWith('/admin/api/gallery')) throw Error('Unexpected smoke request origin'); const r = await fetch(p, { method: m, headers: { 'X-Cakeopedia-Admin': '1', 'Content-Type': 'application/octet-stream' }, body: Uint8Array.from(atob(b), (c) => c.charCodeAt(0)), redirect: 'error' }); let body = null; try { body = await r.json(); } catch { /* not JSON */ } return { status: r.status, body }; }, [BASE, p, method, b64]);
      const alt = 'Synthetic staging gallery test ' + crypto.randomUUID().slice(0, 8), meta = { category: 'floral', alt };
      check((await api('/admin/api/gallery', { method: 'POST', body: 'x' })).status === 403, 'gallery upload without the admin header is refused');
      const up = await bytes(`/admin/api/gallery?category=floral&alt=${encodeURIComponent(alt)}`, 'POST', await png(1));
      const gid = /^g-[0-9a-f]{8}$/.test(up.body?.id ?? '') ? up.body.id : null;
      check(up.status === 201 && !!gid, `synthetic gallery photo uploaded as a draft (${up.status})`);
      if (gid) try {
        const pubImg = async () => (await api(`/api/gallery/${gid}/image`, { cache: 'no-store' })).status;
        const listed = async () => !!(await api('/api/gallery', { cache: 'no-store' })).body?.items?.some((i) => i.id === gid);
        const ownerImg = async () => (await api(`/admin/api/gallery/${gid}/image`, { cache: 'no-store', headers: { 'X-Cakeopedia-Admin': '1' } })).status;
        const item = async () => (await admin('/admin/api/gallery')).body?.items?.find((i) => i.id === gid);
        const setStatus = (status) => admin(`/admin/api/gallery/${gid}`, 'PUT', { ...meta, status });
        check(await pubImg() === 404 && !(await listed()) && await ownerImg() === 200, 'draft photo: owner preview works, public list and image do not show it');
        const p1 = await setStatus('published'); check(p1.status === 200 && p1.body?.rebuild === 'not_configured', `publish ok, rebuild reported honestly (${p1.status} ${p1.body?.rebuild})`);
        check(await pubImg() === 200 && await listed(), 'published photo is served by the public gallery');
        check((await setStatus('draft')).status === 200 && await pubImg() === 404 && !(await listed()), 'unpublished photo leaves the public gallery at once');
        check((await setStatus('published')).status === 200 && await pubImg() === 200, 'republished');
        const rep = await bytes(`/admin/api/gallery/${gid}/image`, 'PUT', await png(2));
        const afterRep = await item();
        check(rep.status === 200 && afterRep?.status === 'draft' && afterRep.width === 2 && await pubImg() === 404, 'replacing a published photo returns it to draft until reviewed again');
        const bad = await bytes(`/admin/api/gallery/${gid}/image`, 'PUT', Buffer.from('not an image').toString('base64'));
        const afterBad = await item();
        check(bad.status === 400 && afterBad?.width === 2 && await ownerImg() === 200, `corrupt replacement refused, previous photo kept (${bad.status})`);
        check((await setStatus('published')).status === 200 && await pubImg() === 200 && await listed(), 'recovered: reviewed replacement republished');
        const del = await admin(`/admin/api/gallery/${gid}`, 'DELETE');
        check(del.status === 200 && del.body?.rebuild === 'not_configured' && await pubImg() === 404 && await ownerImg() === 404 && !(await listed()) && !(await item()), 'deleted: gone from the record, the bucket and the public gallery');
      } finally { if (await (async () => (await admin('/admin/api/gallery')).body?.items?.some((i) => i.id === gid))()) await admin(`/admin/api/gallery/${gid}`, 'DELETE'); }
    }
    if (options.mail) { // needs NOTIFICATIONS_ENABLED=1 on staging; the only recipient is the owner's own mailbox, never a customer
      assertSmokeMailStatus(await admin(`/admin/api/enquiries/${crypto.randomUUID()}/messages`), true);
      const name = 'Synthetic Mail Test ' + crypto.randomUUID();
      const e = await admin('/admin/api/enquiries', 'POST', { name, contact: { kind: 'email', value: OWNER_MAILBOX }, dateUndecided: true, notes: 'Synthetic' });
      if (e.status !== 201) throw Error('Synthetic mail enquiry creation failed');
      const id = e.body?.id ?? (await admin('/admin/api/enquiries?limit=10')).body?.items?.find(x => x.name === name)?.id;
      if (!id) throw Error('Unique synthetic mail enquiry not found');
      if (id) {
        const u = (x) => `/admin/api/enquiries/${id}/${x}`;
        if ((await admin(u('quote'), 'POST', { requestId: crypto.randomUUID(), totalCents: 15000, depositCents: 7500, fulfilment: 'pickup', date: new Date(Date.now() + 30 * 86400000).toISOString().slice(0,10), time: '14:00', expectedVersion: 0 })).status !== 201) throw Error('Synthetic mail quote failed');
        const d = await admin(u('messages/draft'), 'POST', { template: 'quotation' });
        assertSmokeMailDraft(d);
        check(true, 'draft addressed to the approved owner mailbox only');
        const sent = await admin(u('messages'), 'POST', { template: 'quotation', requestId: crypto.randomUUID(), subject: '[Staging test] ' + (d.body?.subject ?? 'Quotation'), body: d.body?.body ?? '' });
        check(sent.status === 200 && sent.body?.message?.state === 'accepted', `Resend accepted the message (${sent.status} ${sent.body?.message?.state})`);
        check((await admin(u('erase'), 'POST', { confirmReference: (await admin(`/admin/api/enquiries/${id}`)).body?.reference })).status === 200, 'synthetic data erased');
      }
    }
    check(errors.length === 0, 'no uncaught closed-mode page errors');
    throw new Error('closed-mode-end');
  }
  check(health.body?.intakeEnabled === true, 'staging intake is enabled for the test (LIVE_ENABLED=1)');
  assertSmokeMailStatus(await admin(`/admin/api/enquiries/${crypto.randomUUID()}/messages`), false);

  // 1. Public pages at phone width.
  for (const path of ['/', '/menu/', '/faq/', '/enquiry/', '/size-guide/', '/collections/floral/']) {
    const res = await page.goto(BASE + path, { waitUntil: 'load' });
    await page.evaluate(settleAuditImages);
    const m = await page.evaluate(() => ({ over: document.documentElement.scrollWidth - innerWidth, broken: [...document.images].filter((i) => i.complete && i.naturalWidth === 0).length, robots: document.querySelector('meta[name=robots]')?.content ?? '' }));
    check(res.status() === 200 && m.over <= 0 && m.broken === 0, `${path}: ${res.status()}, overflow ${m.over}px, broken images ${m.broken}`);
    check(/noindex/.test(m.robots) || /noindex/.test(res.headers()['x-robots-tag'] ?? ''), `${path}: staging is not indexable`);
    if (path === '/' || path === '/menu/') await page.screenshot({ path: join(out, `staging${path.replace(/\//g, '_')}390.png`), fullPage: true });
  }

  // 2. Input validation and fail-closed behaviour on the public API (no bot token, junk).
  await page.goto(BASE + '/enquiry/', { waitUntil: 'load' });
  const junk = await api('/api/enquiries', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
  check(junk.status >= 400 && junk.status < 500, `empty enquiry refused with a 4xx (${junk.status})`);
  const noTok = await api('/api/uploads', { method: 'POST', headers: { 'Content-Type': 'image/png' }, body: 'not an image' });
  check(noTok.status >= 400 && noTok.status < 500, `upload without a bot token refused (${noTok.status})`);
  const csrf = await api('/admin/api/enquiries', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: 'x', contact: { kind: 'instagram', value: '@x' } }) });
  check(csrf.status >= 400 && csrf.status < 500, `owner write without the admin header refused (${csrf.status})`);

  if (failures.length) throw Error('pre-submit smoke checks failed');
  // 3. Real enquiry through the current single form; client rejects corrupt images before upload.
  // generated, not a pasted constant: the earlier hard-coded 1x1 PNG had a bad IDAT CRC, so browsers rightly refused it
  const png = await sharp({ create: { width: 64, height: 48, channels: 3, background: { r: 214, g: 150, b: 120 } } }).png().toBuffer();
  const manual = process.env.MANUAL === '1', syntheticName = 'Staging Smoke ' + (manual ? crypto.randomUUID().slice(0, 8) : crypto.randomUUID());
  const eventDate = new Date(Date.now() + 30 * 86400000).toISOString().slice(0,10);
  if (manual) { // Turnstile can refuse this script-driven window: a person sends the form from an everyday browser instead, and the owner checks below run on it
    const photo = resolve(out, 'manual-test-photo.png'); writeFileSync(photo, png);
    console.log(`>>> In your normal browser open ${BASE}/enquiry/ and send one enquiry.\n>>> Name: ${syntheticName}\n>>> Email: staging.smoke@example.invalid\n>>> Photo: ${photo}\n>>> Other answers: anything synthetic. Waiting up to 12 minutes...`);
    let arrived = false;
    for (const t1 = Date.now(); !arrived && Date.now() - t1 < 720_000;) { await page.waitForTimeout(5000); arrived = !!(await admin('/admin/api/enquiries?limit=10')).body?.items?.some((x) => x.name === syntheticName); }
    check(arrived, 'public enquiry sent by a person through the real form and security check');
    if (!arrived) throw Error('no manual enquiry arrived');
  } else {
  await page.fill('#f-date', eventDate); await page.selectOption('#f-size', { index: 1 }); await page.selectOption('#f-serv', '25');
  await page.selectOption('#f-flavour', 'Not sure yet'); await page.fill('#f-theme', 'Synthetic floral');
  await page.fill('#f-name', syntheticName); await page.fill('#f-contact', 'staging.smoke@example.invalid'); await page.check('#f-ack');
  await page.setInputFiles('#f-ph', { name: 'fake.png', mimeType: 'image/png', buffer: Buffer.from('this is plain text, not a picture') });
  await page.locator('[data-err="photos"]').getByText(/This photo format is not supported/).waitFor({ timeout: 15000 });
  check((await page.locator('#ph-count').textContent()).includes('0 of 3'), 'corrupt photo rejected before upload');
  await page.setInputFiles('#f-ph', { name: 'ok.png', mimeType: 'image/png', buffer: png });
  console.log('>>> Complete the security check for the photo, if prompted.');
  await page.locator('#bot4').scrollIntoViewIfNeeded(); await page.bringToFront();
  await page.getByText('1 of 3 chosen', { exact:true }).waitFor({ timeout: 180000 });
  check(true, 'valid photo accepted and attached');
  console.log('>>> Complete the security check again before sending.');
  await page.locator('#bot4').scrollIntoViewIfNeeded();
  await page.waitForFunction(() => { try { return !!window.turnstile?.getResponse(); } catch { return false; } }, null, { timeout: 180000 });
  await page.click('#btn-next');
  await page.waitForURL(/enquiry-received\/\?ref=CK-/, { timeout: 25000 });
  check(true, 'actual public enquiry submitted and confirmation reached');
  const copy = await page.locator('main').innerText();
  check(!/email you|confirmation email|we have emailed/i.test(copy), 'thank-you page promises no automatic email');
  }

  // 4. Owner: locate the unique synthetic enquiry from the successful public form; no admin fallback.
  const list = await admin('/admin/api/enquiries?limit=10');
  const mine = list.body?.items?.find((x) => x.name === syntheticName);
  check(!!mine, 'the synthetic enquiry appears in the owner list');
  if (mine) {
    const id = mine.id, u = (s) => `/admin/api/enquiries/${id}/${s}`;
    const q = await admin(u('quote'), 'POST', { requestId: crypto.randomUUID(), totalCents: 15000, depositCents: 7500, fulfilment: 'pickup', date: eventDate, time: '14:00', expectedVersion: 0 });
    check(q.status === 201, `quote saved (${q.status})`);
    check((await admin(u('status'), 'POST', { status: 'confirmed', expected: 'new' })).status === 409, 'confirming before the deposit is refused');
    const pay = await admin(u('payments'), 'POST', { requestId: crypto.randomUUID(), kind: 'deposit', amountCents: 7500, receivedOn: new Date().toISOString().slice(0,10) });
    check(pay.status === 201, `deposit recorded (${pay.status})`);
    check((await admin(u('status'), 'POST', { status: 'confirmed', expected: 'new' })).status === 200, 'order confirmed once the deposit is recorded');
    const detail = await admin(`/admin/api/enquiries/${id}`);
    check(detail.body?.pictures?.length === 1 && detail.body?.order?.balanceCents === 7500, 'detail shows one attached picture and the balance');
    await page.goto(BASE + '/admin/', { waitUntil: 'networkidle' });
    await page.locator('#inbox ul button.row', { hasText: syntheticName }).first().click();
    await page.locator('#detail').getByRole('heading', { name: 'Message the customer' }).waitFor({ timeout: 10000 });
    // Do not capture the owner inbox: unrelated customer rows may be visible.
    await page.locator('#detail select').last().selectOption('confirmation');
    await page.getByRole('button', { name: 'Prepare draft' }).click();
    await page.waitForFunction(() => /Your Cakeopedia order/.test(document.querySelector('#detail input[maxlength="200"]')?.value ?? ''), null, { timeout: 10000 }).then(() => check(true, 'Messages: confirmation draft prepared from the real quote'), () => check(false, 'Messages: confirmation draft prepared'));
    const body = await page.locator('#detail textarea[maxlength="8000"]').inputValue();
    check(body.includes('$150.00') && body.includes('$75.00') && !/huma|gmail/i.test(body), 'Messages: draft has the right amounts and no owner mailbox');
    assertSmokeMailStatus(await admin(u('messages')), false);
    await page.getByRole('button', { name: 'Send message' }).click();
    await page.getByText('Sending is switched off.').first().waitFor({ timeout: 8000 }).then(() => check(true, 'Messages: send is refused while email is switched off'), () => check(false, 'Messages: send is refused while email is switched off'));
    const hist = await admin(u('messages'));
    check(hist.body?.mailEnabled === false && hist.body?.items?.length === 0, 'no message was stored or sent (mailEnabled false, history empty)');
    check((await admin(`/admin/api/messages/${crypto.randomUUID()}/retry`, 'POST')).status === 503, 'retry endpoint is closed while email is off');
    // close then erase the synthetic customer's data
    check((await admin(u('status'), 'POST', { status: 'closed', expected: 'confirmed' })).status === 200, 'order closed');
    check((await admin(u('erase'), 'POST', { confirmReference: detail.body.reference })).status === 200, 'synthetic customer data erased (picture deleted from private storage)');
    const after = await admin(`/admin/api/enquiries/${id}`);
    check(after.body?.payload?.erased === true && after.body?.pictures?.length === 0, 'after erase: payload anonymised, no pictures');
  }

  // 5. Rate limiting: a burst of junk submissions from one client must hit 429.
  await page.goto(BASE + '/enquiry/', { waitUntil: 'load' });
  const codes = []; for (let i = 0; i < 8; i++) codes.push((await api('/api/enquiries', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })).status);
  check(codes.includes(429), `rate limiter answers 429 during a burst (${codes.join(',')})`);
  check(errors.length === 0, 'no uncaught page errors' + (errors.length ? ': ' + errors[0] : ''));
} catch (e) { if (e.message !== 'closed-mode-end') check(false, `aborted: ${e.message}`); }
finally { await ctx.close(); }
console.log(failures.length ? `\n${failures.length} FAILED` : '\nAll staging smoke checks passed');
process.exit(failures.length ? 1 : 0);
