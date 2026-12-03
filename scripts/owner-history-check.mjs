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
    // Exercise the separate inbox list through the actual owner UI.
    const inboxPage = await context.newPage();
    const first = { id, name: 'First synthetic enquiry', status: 'new' };
    const second = { id: '99ac434f-763c-4568-9db1-7ffba3c6dbf4', name: 'Second synthetic enquiry', status: 'new' };
    let moreRequests = 0, releaseMore, startedMore;
    const moreStarted = new Promise(resolve => { startedMore = resolve; });
    const morePending = new Promise(resolve => { releaseMore = resolve; });
    await inboxPage.route('**/*', async r => {
      const u = new URL(r.request().url());
      if (u.origin !== base.origin) return r.abort();
      if (!u.pathname.startsWith('/admin/api/')) return r.continue();
      if (u.pathname === '/admin/api/attention') return r.fulfill({ json: { newCount: 0, quoted: [], balances: [], week: [] } });
      if (u.pathname === '/admin/api/enquiries') {
        if (u.searchParams.has('beforeId')) {
          moreRequests++; startedMore();
          await morePending;
          return r.fulfill({ json: { items: [first, second], next: null } });
        }
        return r.fulfill({ json: { items: [first], next: { beforeAt: 2000, beforeId: id } } });
      }
      return r.fulfill({ json: {} });
    });
    await inboxPage.goto(new URL('/admin/', base).href);
    const more = inboxPage.getByRole('button', { name: 'Load more' });
    await more.click();
    await moreStarted;
    try {
      assert.equal(await more.isDisabled(), true, 'an in-flight page must lock repeat activation');
      await more.evaluate(b => b.click());
      assert.equal(moreRequests, 1);
    } finally { releaseMore(); }
    await inboxPage.getByText(second.name, { exact: true }).waitFor();
    assert.equal(await inboxPage.getByText(first.name, { exact: true }).count(), 1, 'overlapping pages must not duplicate rows');
    assert.equal(await more.count(), 0, 'exhausted cursor removes pagination');
    console.log('PASS owner inbox pagination loading lock and overlapping-page deduplication');

  } finally { await context.close(); }
}
