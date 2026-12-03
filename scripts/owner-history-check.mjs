import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';

// Local UI fixture only; worker authorisation/pagination is tested separately with D1.
export async function checkOwnerHistory(browser, base) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
  try {
    const page = await context.newPage(), errors = [];
    page.on('pageerror', e => errors.push(String(e)));
    const id = '89ac434f-763c-4568-9db1-7ffba3c6dbf4';
    let attempts = 0, release;
    const pending = new Promise(resolve => { release = resolve; });
    await page.route('**/*', async r => {
      const u = new URL(r.request().url());
      if (u.origin !== base.origin) return r.abort();
      if (!u.pathname.startsWith('/admin/api/')) return r.continue();
      let body = {};
      if (u.pathname === '/admin/api/attention') body = { newCount: 0, quoted: [], balances: [], week: [] };
      else if (u.pathname === '/admin/api/enquiries') body = { items: [], next: null };
      else if (u.pathname === `/admin/api/enquiries/${id}`) {
        if (u.search) {
          attempts++;
          assert.equal(u.searchParams.get('eventsBeforeAt'), '2000');
          assert.equal(u.searchParams.get('eventsBeforeRow'), '51');
          if (attempts === 1) return r.fulfill({ status: 503, json: { error: 'unavailable' } });
          await pending;
        }
        body = { id, reference: 'CK-synthetic', status: 'new', payload: { name: 'Synthetic', contact: { kind: 'instagram', value: 'synthetic' } }, pictures: [], order: { quote: null, payments: [] },
          events: u.search ? Array.from({ length: 50 }, (_, i) => ({ at: 1000 + i, status: 'replied', note: `Earlier synthetic entry ${i}` })) : [{ at: 2000, status: 'replied', note: 'Latest synthetic entry' }],
          eventsNext: u.search ? null : { beforeAt: 2000, beforeRow: 51 } };
      }
      return r.fulfill({ json: body });
    });
    await page.goto(new URL(`/admin/#enquiry=${id}`, base).href);
    const history = page.getByRole('list', { name: 'Status history' });
    await history.waitFor();
    const earlier = page.getByRole('button', { name: 'Load earlier history' });
    await earlier.click();
    await page.getByText('Could not load earlier history. Please try again.').waitFor();
    assert.equal(await history.locator('li').count(), 1, 'failure preserves visible history');
    await earlier.click();
    await page.getByRole('button', { name: 'Loading history…', disabled: true }).waitFor();
    await page.getByRole('button', { name: 'Loading history…' }).evaluate(b => b.click());
    assert.equal(attempts, 2, 'loading state prevents duplicate requests');
    release();
    await page.getByText('50 earlier entries loaded.').waitFor();
    assert.equal(await history.locator('li').count(), 51);
    assert.match(await history.locator('li').first().textContent(), /Earlier synthetic entry/);
    assert.equal(await history.locator('li').first().evaluate(e => e === document.activeElement), true, 'focus moves to loaded history');
    assert.equal(await history.locator('li').first().evaluate(e => { const r = e.getBoundingClientRect(); return document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) === e; }), true, 'loaded entry focus is visible below fixed chrome');
    assert.equal(await earlier.count(), 0, 'completed history has no further loading action');
    assert.deepEqual(errors, []);
    mkdirSync('ui-layout-evidence', { recursive: true });
    for (const width of [390, 1440]) {
      await page.setViewportSize({ width, height: 844 });
      await history.scrollIntoViewIfNeeded();
      await page.screenshot({ path: `ui-layout-evidence/${browser.browserType().name()}-owner-history-${width}.png` });
    }
    console.log('PASS owner history retry, loading lock, chronological prepend and keyboard focus');
  } finally { await context.close(); }
}
