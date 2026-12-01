import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
const read = (p) => readFile(new URL(`../dist/${p}`, import.meta.url), 'utf8');

test('home is a non-indexable preview with accessible structure, no form and no autoplaying audio', async () => {
  const html = await read('index.html');
  assert.match(html, /<html\b[^>]*\blang="en"/);
  assert.match(html, /name="robots" content="noindex, nofollow"/);
  assert.match(html, /href="#main"/);
  assert.match(html, /id="main"/);
  assert.match(html, /<h1/);
  assert.doesNotMatch(html, /<video/);
  assert.doesNotMatch(html, /<form|application\/ld\+json/);
  const robots = await read('robots.txt');
  assert.match(robots, /Disallow: \//);
});

test('every creation page has explicit image dimensions, alt text and a non-menu notice', async () => {
  const index = await read('creations/index.html');
  const slugs = [...index.matchAll(/href="\/creations\/([a-z0-9-]+)\/"/g)].map((m) => m[1]);
  assert.ok(slugs.length >= 15);
  for (const slug of new Set(slugs)) {
    const html = await read(`creations/${slug}/index.html`);
    assert.match(html, /<h1/);
    assert.match(html, /not an item you can order as shown/);
    assert.doesNotMatch(html, /\$\d/); // no invented prices
    for (const img of html.match(/<img\b[^>]*>/g) ?? []) {
      assert.match(img, /\bwidth="\d+"/);
      assert.match(img, /\bheight="\d+"/);
      assert.match(img, /\balt="[^"]+"/);
    }
  }
});

test('enquiry stays closed: no form, no file input, and links to Instagram', async () => {
  const html = await read('enquiry/index.html');
  assert.doesNotMatch(html, /<form|type="file"/);
  assert.match(html, /instagram\.com\/cakeopedia\.austin/);
  assert.match(html, /your date, serving size, flavour and theme, up to three optional inspiration pictures and additional comments/);
  assert.doesNotMatch(html, /your style, occasion, date and ideas/);
  assert.match(html, /An enquiry is a request, not an order/);
});

test('no original-media paths or private provenance in built pages', async () => {
  for (const p of ['index.html', 'creations/index.html']) {
    const html = await read(p);
    assert.doesNotMatch(html, /CakeopediaMedia|C:\\|OneDrive|\.HEIC|1000\d{6}/i);
  }
});

test('collections are crawlable links with correct semantics, and the preview emits noindex headers', async () => {
  for (const cat of ['floral', 'custom-theme', 'vintage']) {
    const html = await read(`collections/${cat}/index.html`);
    assert.match(html, /<h1/);
    assert.match(html, /aria-current="page"/);
    assert.doesNotMatch(html, /aria-pressed/);
  }
  assert.match(await read('creations/index.html'), /href="\/collections\/floral\/"/);
  assert.match(await read('_redirects'), /\/collections\/celebration\/ \/collections\/custom-theme\/ 301/); // retired categories keep working as real 301s
  assert.match(await read('_redirects'), /\/collections\/minis \/collections\/custom-theme\/ 301/);
  const hub = await read('collections/index.html');
  assert.match(hub, /href="\/menu\/"[^>]*>Menu and Pricing<\/a>/);
  assert.deepEqual([...hub.matchAll(/class="c-cat c-cat--\d"/g)].length, 3); // exactly three inspiration categories
  for (const k of ['floral', 'custom-theme', 'vintage']) assert.match(hub, new RegExp(`href="/collections/${k}/"`));
  assert.match(await read('_headers'), /X-Robots-Tag: noindex/);
  assert.match(await read('_headers'), /Content-Security-Policy: frame-ancestors 'none'\r?\n  X-Frame-Options: DENY/);
});

test('owner page is noindex, has no public nav, and its headers are not cacheable', async () => {
  const html = await read('admin/index.html');
  assert.match(html, /name="robots" content="noindex, nofollow"/);
  assert.doesNotMatch(html, /href="\/creations\/"/);
  assert.match(await read('_headers'), /\/admin\/\*\n  X-Robots-Tag: noindex, nofollow\n  Cache-Control: no-store/);
});

test('menu concept is non-indexable and contains no fabricated prices or products', async () => {
  const html = await read('concepts/menu-guide/index.html');
  assert.match(html, /name="robots" content="noindex, nofollow"/);
  assert.match(html, /Menu in preparation/);
  assert.doesNotMatch(html, /\$\d|<form/);
  assert.doesNotMatch(await read('index.html'), /href="\/concepts\/menu-guide/);
});

test('30 Nov owner amendments: menu order, price/serving rows, no rejected copy, Studio gone, renamed labels', async () => {
  const text = (h) => h.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  const menu = text(await read('menu/index.html'));
  const order = ['Flavours', 'Starting prices by size and servings', 'Add-ons', 'Celebration Cakes', 'Cupcakes', 'Brownies'].map((h) => menu.indexOf(h, menu.indexOf('Baked from scratch')));
  assert.ok(order.every((n, i) => n > 0 && (i === 0 || n > order[i - 1])), 'section order');
  for (const row of ['6 inches From $135 Serves 20 people', '7 inches From $145 Serves 25 people', '8 inches From $170 Serves 32 people', '9 inches From $210 Serves 38 people', '10 inches From $250 Serves 45 people', 'Artificial flowers $15', 'Acrylic topper Subject to size and availability. $20']) assert.ok(menu.includes(row), row);
  assert.ok(menu.indexOf('Rasmalai Cake') > menu.indexOf('Coffee Chocolate Cake') && menu.includes('Extra charges for Rasmalai cake.'));
  assert.doesNotMatch(menu, /In short|being confirmed for the current season|Choose a flavour, tell us/i);
  assert.match(await read('menu/index.html'), /href="\/size-guide\/"/);
  const size = text(await read('size-guide/index.html')), care = text(await read('cake-care/index.html'));
  assert.match(size, /Serving size guide/); assert.doesNotMatch(size, /In short/i);
  assert.match(care, /Cake care instructions/); assert.doesNotMatch(care, /In short|From our kitchen|A few simple habits/i);
  for (const p of ['index', 'menu/index', 'how-it-works/index', 'size-guide/index', 'enquiry/index']) {
    const h = await read(`${p}.html`);
    assert.doesNotMatch(h, /Studio|How it works|Share your idea/, p);
    assert.match(h, /c-tabbar[\s\S]*Home[\s\S]*Collections[\s\S]*Enquiry[\s\S]*Saved/, p);
  }
  assert.match(await read('how-it-works/index.html'), /Tell us your requirements/);
  await assert.rejects(read('studio/index.html')); // route removed; _redirects sends /studio/ home
  assert.match(await read('_redirects'), /\/studio\/ \/ 301/);
});


test('closed enquiry guidance agrees across FAQ and ordering guide', async () => {
  for (const p of ['faq/index.html', 'how-it-works/index.html']) {
    const html = await read(p);
    assert.match(html, /When online enquiries are open, you can add up to three pictures from anywhere/, p);
    assert.match(html, /If the form is closed, please message Cakeopedia on Instagram/, p);
    assert.doesNotMatch(html, /The enquiry form lets you add|Yes\. Add up to three photos/, p);
  }
});
