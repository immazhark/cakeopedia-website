// Browser-engine proof of the open form, with deterministic synthetic transports.
// This is not a live Turnstile, Worker, real-device or production test.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { firefox, webkit } from 'playwright-core';
import sharp from 'sharp';

const base = new URL(process.env.BASE ?? 'http://127.0.0.1:4321');
assert.ok(['127.0.0.1', 'localhost'].includes(base.hostname) && base.protocol === 'http:', 'local synthetic tests only');
const axePath = createRequire(import.meta.url).resolve('axe-core/axe.min.js');
const picture = await sharp({ create: { width: 160, height: 120, channels: 3, background: '#91ae8f' } }).png().toBuffer();
const attachmentId = '89ac434f-763c-4568-9db1-7ffba3c6dbf4';
const receipt = 'CK-3f0c1c52-8f3e-4a7e-9f5b-0d2d6e8e6a11';
const widget = "window.turnstile={render(el,o){this.o=o;return 'synthetic-widget'},reset(){queueMicrotask(()=>this.o.callback('synthetic-test-token'))},remove(){}};window.syntheticUnlock=()=>window.turnstile.o.callback('synthetic-test-token')";
for (const [engine, type] of Object.entries({ firefox, webkit })) {
  const browser = await type.launch();
  try {
    // With scripts blocked, do not invite someone to type details into a non-working form.
    const offline = await browser.newContext({viewport:{width:390,height:844}, javaScriptEnabled:false});
    try {
      const p = await offline.newPage();
      await p.goto(new URL('/enquiry/',base).href);
      assert.equal(await p.locator('#f-name').isDisabled(),true,'personal input unavailable without initialized JS');
      assert.equal(await p.locator('#btn-next').isDisabled(),true,'cannot submit a native GET form');
      assert.equal(await p.locator('#form-unavailable').isVisible(),true,'clear fallback message');
      assert.match(await p.locator('#form-unavailable a').getAttribute('href'),/^https:\/\/www\.instagram\.com\/cakeopedia\.austin\//);
      console.log('PASS '+engine+' script-disabled enquiry fallback');
    } finally { await offline.close(); }
    for (const width of [320, 390, 1440]) {
      const context = await browser.newContext({ viewport: { width, height: 844 }, reducedMotion: 'reduce' });
      const page = await context.newPage();
      const errors = [], submissions = [];
      let uploads = 0, removals = 0;
      page.on('pageerror', e => errors.push(String(e)));
      await page.route('**/*', async route => {
        const url = new URL(route.request().url());
        if (url.origin === 'https://challenges.cloudflare.com') {
          if (url.pathname === '/turnstile/v0/api.js') return route.fulfill({ contentType: 'application/javascript', body: widget });
          return route.abort();
        }
        if (url.origin !== base.origin) return route.abort();
        if (url.pathname === '/api/catalogue') {
          return route.fulfill({ status: 200, json: { version: 7, catalogue: { flavours: [
            { name: 'Synthetic available flavour', available: true },
            { name: 'Synthetic paused flavour', available: false },
          ] } } });
        }
        if (url.pathname === '/api/uploads' && route.request().method() === 'POST') {
          uploads++;
          assert.equal(route.request().headers()['x-bot-token'], 'synthetic-test-token');
          return route.fulfill({ status: 201, json: { attachmentId } });
        }
        if (url.pathname === '/api/uploads/' + attachmentId && route.request().method() === 'DELETE') {
          removals++;
          return route.fulfill({ status: 204 });
        }
        if (url.pathname === '/api/enquiries') {
          submissions.push(route.request().postDataJSON());
          return route.fulfill(submissions.length === 1 ? { status: 503, json: { error: 'receipt_unconfirmed' } } : submissions.length === 2 ? { status: 201, json: { reference: 'invalid' } } : { status: 200, json: { reference: receipt } });
        }
        return route.continue();
      });
      try {
        await page.goto(new URL('/enquiry/', base).href);
        await page.locator('#btn-next').waitFor();
        await page.waitForFunction(()=>!document.getElementById('btn-next').matches(':disabled'));
        assert.equal(await page.locator('#form-unavailable').isVisible(),false,'fallback hidden only after initialization');
        await page.locator('#f-flavour option[value="Synthetic available flavour"]').waitFor({ state: 'attached', timeout: 5000 });
        assert.deepEqual(await page.locator('#f-flavour option').evaluateAll(options => options.map(o => o.value)), ['', 'Synthetic available flavour', 'Not sure yet'], 'only current available published flavours and the unsure option');

        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, 'no horizontal overflow');
        assert.equal(await page.locator('[data-pick],[data-occ],#creation-chip').count(), 0, 'no cake picker');
        await page.locator('#btn-next').focus();
        await page.keyboard.press('Enter');
        await page.waitForFunction(() => document.activeElement?.id === 'f-date');
        assert.equal(await page.locator('#f-date').getAttribute('aria-invalid'), 'true');
        assert.equal(await page.locator('#f-servings').getAttribute('aria-describedby'), 'serv-h err-servings');
        await page.fill('#f-date', '2099-01-15');
        await page.fill('#f-servings', '24');
        assert.equal(await page.locator('#f-servings').getAttribute('aria-describedby'), 'serv-h');
        await page.selectOption('#f-flavour', 'Not sure yet');
        await page.fill('#f-theme', 'Synthetic floral theme');
        await page.fill('#f-name', 'Synthetic Tester');
        await page.locator('[data-kind="phone"]').click();
        assert.equal(await page.locator('#f-contact').getAttribute('type'), 'tel');
        await page.fill('#f-contact', '(512) 555-0100');
        await page.check('#f-ack');
        await page.waitForFunction(() => typeof window.syntheticUnlock === 'function');
        // A pending selection must be cancellable even before the widget issues a token.
        await page.setInputFiles('#f-ph', { name: 'synthetic.png', mimeType: 'image/png', buffer: picture });
        await page.locator('#photo-cancel').waitFor({ state: 'visible' });
        assert.equal(await page.locator('#f-ph').isDisabled(), true);
        await page.locator('#btn-next').evaluate(el => el.click());
        assert.equal(submissions.length, 0);
        await page.locator('#photo-cancel').click();
        assert.equal(await page.locator('#f-ph').isDisabled(), false);
        await page.evaluate(() => window.syntheticUnlock());
        assert.equal(uploads, 0, 'cancelled photo never uploads');
        await page.setInputFiles('#f-ph', { name: 'synthetic.png', mimeType: 'image/png', buffer: picture });
        await page.waitForFunction(() => document.getElementById('ph-count')?.textContent === '1 of 3 added' && !document.getElementById('f-ph').disabled);
        assert.equal(uploads, 1);
        await page.getByRole('button', { name: 'Remove photo 1' }).click();
        await page.waitForFunction(() => document.getElementById('ph-count')?.textContent === '0 of 3 added');
        assert.equal(removals, 1);
        assert.equal(await page.evaluate(() => document.activeElement?.id), 'f-ph', 'focus returns after photo removal');
        await page.addScriptTag({ path: axePath });
        const violations = await page.evaluate(async () => (await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa'] } })).violations.map(v => v.id));
        assert.deepEqual(violations, [], 'automated accessibility rules');
        await page.locator('#btn-next').evaluate(el => el.click());
        await page.locator('#sent-fail .c-errbox').waitFor();
        assert.equal(await page.locator('#f-theme').inputValue(), 'Synthetic floral theme');
        assert.equal(await page.locator('#f-contact').inputValue(), '(512) 555-0100');
        await page.locator('#btn-next').evaluate(el => el.click());
        await page.locator('#sent-fail .c-errbox').waitFor();
        assert.equal(await page.locator('#f-contact').inputValue(), '(512) 555-0100');
        assert.equal(new URL(page.url()).pathname, '/enquiry/', 'invalid HTTP success does not confirm receipt');
        await page.locator('#btn-next').evaluate(el => el.click());
        await page.waitForURL('**/enquiry-received/?ref='+receipt);
        await page.locator('#ref').waitFor({state:'visible'});
        assert.equal(await page.locator('#ref-value').textContent(),receipt);
        assert.equal(submissions.length, 3);
        assert.equal(submissions[0].submissionId, submissions[2].submissionId);
        assert.equal(submissions[0].submissionId, submissions[1].submissionId, 'same idempotency key on retry');
        assert.deepEqual(submissions[1].attachmentIds, []);
        assert.equal(submissions[1].contact.kind, 'phone');
        assert.deepEqual(errors, [], 'no uncaught page errors');
        console.log('PASS ' + engine + ' ' + width + 'px: open form, keyboard, hints, attachments, cancellation, retry, axe');
      } finally { await context.close(); }
    }
  } finally { await browser.close(); }
}
