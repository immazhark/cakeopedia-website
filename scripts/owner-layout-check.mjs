// Owner area layout proof with synthetic API responses: quote editor, calendar counts, prices and photos at 360/390/768/1280.
// Checks no horizontal overflow, 44px touch targets, that the fixed bottom tabs never cover the last control, and the new labels.
// Local synthetic data only. Needs the site running (npm run dev). Screenshots go to the gitignored ui-layout-evidence/ folder.
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { firefox, webkit } from 'playwright-core';
import { defaultCatalogue } from '../src/data/catalogue.ts';

const base = new URL(process.env.BASE ?? 'http://127.0.0.1:4321');
assert.ok(['127.0.0.1', 'localhost'].includes(base.hostname), 'local synthetic tests only');
mkdirSync('ui-layout-evidence', { recursive: true });
const month = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Chicago' }).slice(0, 7);
const orders = [{ id: 'e1', name: 'Synthetic Customer', date: `${month}-12`, time: '10:00', fulfilment: 'pickup' }, { id: 'e2', name: 'Second Customer', date: `${month}-12`, time: '13:30', fulfilment: 'pickup' }];
const detail = { reference: 'CK-3f0c1c52-8f3e-4a7e-9f5b-0d2d6e8e6a11', status: 'confirmed', pictures: [], events: [], eventsNext: null,
  payload: { name: 'Synthetic Customer', contact: { kind: 'email', value: 'x@example.invalid' }, eventDate: `${month}-12`, servings: null, size: 'Not sure — please advise', theme: 'Pink floral', flavour: 'Not sure yet', notes: 'Synthetic', addons: [], fulfilment: 'pickup' },
  order: { quote: { version: 2, totalCents: 20000, depositCents: 10000, fulfilment: 'pickup', date: `${month}-12`, time: '10:00', designNotes: 'Blue roses', prepNotes: 'Bake the day before' }, payments: [], paidCents: 0, balanceCents: 20000 } };
const api = (path) => {
  if (path.startsWith('/admin/api/calendar')) return { orders, busy: [{ date: `${month}-20`, note: '' }], counts: { [`${month}-12`]: 2 } };
  if (path === '/admin/api/enquiries/e1') return detail;
  if (path.startsWith('/admin/api/enquiries')) return { items: [], next: null };
  if (path.startsWith('/admin/api/attention')) return { newCount: 0, quoted: [], balances: [], week: [] };
  if (path === '/admin/api/catalogue') return { draft: { revision: 1, updatedAt: null, catalogue: defaultCatalogue }, published: null };
  if (path === '/admin/api/catalogue/history') return { items: [] };
  if (path === '/admin/api/gallery') return { items: [{ id: 'g-0a1b2c3d', category: 'floral', alt: 'Synthetic pink cake', status: 'draft', width: 160, height: 120, updatedAt: 'x' }] };
  return {};
};
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');

for (const [engine, type] of Object.entries({ firefox, webkit })) {
  const browser = await type.launch();
  try {
    for (const width of [360, 390, 768, 1280]) {
      const context = await browser.newContext({ viewport: { width, height: 800 }, reducedMotion: 'reduce' }), page = await context.newPage(), errors = [];
      page.on('pageerror', (e) => errors.push(String(e)));
      await page.route('**/*', (route) => {
        const url = new URL(route.request().url());
        if (url.origin !== base.origin) return route.abort();
        if (url.pathname === '/admin/api/gallery/g-0a1b2c3d/image') return route.fulfill({ contentType: 'image/png', body: png });
        if (url.pathname.startsWith('/admin/api/')) return route.fulfill({ status: 200, json: api(url.pathname + url.search) });
        return route.continue();
      });
      const audit = async (label) => {
        const r = await page.evaluate(() => {
          const tabs = document.querySelector('.admin .tabs'), fixed = getComputedStyle(tabs).position === 'fixed';
          const visible = [...document.querySelectorAll('.admin section:not([hidden]) :is(button,a[href],input:not([type=hidden]),select,textarea)')].filter((e) => e.offsetParent !== null);
          const small = visible.filter((e) => e.type !== 'checkbox' && e.type !== 'file' && e.getBoundingClientRect().height < 44).map((e) => (e.textContent || e.id || e.tagName).slice(0, 30));
          scrollTo(0, document.documentElement.scrollHeight);
          const last = visible.at(-1)?.getBoundingClientRect(), top = tabs.getBoundingClientRect().top;
          return { overflow: document.documentElement.scrollWidth > innerWidth, small, coveredByTabs: !!(fixed && last && last.bottom > top + 1) };
        });
        assert.equal(r.overflow, false, `${engine} ${width} ${label}: horizontal overflow`);
        assert.deepEqual(r.small, [], `${engine} ${width} ${label}: controls under 44px tall`);
        assert.equal(r.coveredByTabs, false, `${engine} ${width} ${label}: fixed tabs cover the last control`);
        await page.evaluate(() => scrollTo(0, 0));
        await page.screenshot({ path: `ui-layout-evidence/owner-${engine}-${width}-${label}.png`, fullPage: true });
      };
      await page.goto(new URL('/admin/', base).href);
      await page.locator('[data-tab="calendar"]').click();
      await page.getByText('2 orders').first().waitFor();
      assert.ok(await page.getByText('0 orders').first().isVisible(), 'a day with no orders reads 0 orders');
      assert.equal(await page.locator('.cal-day', { hasText: 'Busy' }).locator('.cal-count').first().textContent(), '0 orders', 'busy day with no orders still reads 0 orders');
      await audit('calendar');
      await page.locator('.cal-day .row', { hasText: 'Synthetic Customer' }).click();
      await page.getByText('Quote (version 2)').waitFor();
      assert.ok(await page.getByLabel('Customization needed').isVisible()); assert.equal(await page.getByText('Agreed design').count(), 0); assert.equal(await page.getByText('Preparation notes').count(), 0);
      assert.equal(await page.getByLabel('Customization needed').inputValue(), 'Blue roses');
      await audit('quote');
      await page.locator('[data-tab="prices"]').click(); await page.getByText('Tiered cakes').first().waitFor(); await audit('prices');
      await page.locator('[data-tab="gallery"]').click(); await page.getByText('Draft (not on the website)').waitFor(); await audit('photos');
      assert.deepEqual(errors, [], `${engine} ${width}: page errors`);
      await context.close();
    }
    console.log(`PASS ${engine} owner area: 360/390/768/1280 calendar counts, quote editor labels, prices, photos; no overflow, 44px targets, tabs never cover controls`);
  } finally { await browser.close(); }
}
