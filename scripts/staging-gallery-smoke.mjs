// Staging proof of the owner gallery workflow with one SYNTHETIC picture that is removed again at the end. Cloudflare Access is not bypassed:
// it reuses the signed-in smoke profile (a visible Edge window; log in once if asked). Touches only the gallery bucket and table.
import { join } from 'node:path';
import { mkdirSync } from 'node:fs';
import { chromium, devices } from 'playwright-core';
const BASE = process.env.STAGING_BASE ?? 'https://cakeopedia-staging.mazharkhan-it.workers.dev';
mkdirSync('staging-smoke-out', { recursive: true });
const ctx = await chromium.launchPersistentContext(join(process.env.LOCALAPPDATA ?? '.', 'cakeopedia-smoke-profile'), { channel: 'msedge', headless: false, ...devices['Pixel 7'], viewport: { width: 390, height: 844 } });
const page = ctx.pages()[0] ?? await ctx.newPage();
let failed = 0; const check = (ok, m) => { console.log(`${ok ? 'PASS' : 'FAIL'} ${m}`); if (!ok) failed++; };
try {
  await page.goto(BASE + '/admin/', { waitUntil: 'load' });
  for (let i = 0; i < 300 && new URL(page.url()).origin !== BASE; i++) await page.waitForTimeout(2000);
  const call = (path, method = 'GET', headers = {}, makeBody) => page.evaluate(async ([p, m, h, mk]) => {
    let body; if (typeof mk === 'string') body = mk; else if (mk) { const c = new OffscreenCanvas(mk, 120); const g = c.getContext('2d'); g.fillStyle = '#91ae8f'; g.fillRect(0, 0, mk, 120); body = await c.convertToBlob({ type: 'image/png' }); }
    const r = await fetch(p, { method: m, headers: h, cache: 'no-store', ...(body ? { body } : {}) });
    const t = r.headers.get('content-type') ?? ''; return { status: r.status, type: t, json: t.includes('json') ? await r.json().catch(() => null) : null };
  }, [path, method, headers, makeBody]);
  const adm = { 'X-Cakeopedia-Admin': '1' };
  const q = '?category=floral&alt=' + encodeURIComponent('Synthetic test picture, to be removed');
  check((await call('/admin/api/gallery' + q, 'POST', {}, 160)).status === 403, 'upload without the admin header is refused');
  check((await call('/admin/api/gallery' + q, 'POST', adm, false)).status === 400, 'upload with no image is refused');
  const add = await call('/admin/api/gallery' + q, 'POST', adm, 160), id = add.json?.id;
  check(add.status === 201 && /^g-[0-9a-f]{8}$/.test(id ?? ''), 'draft created from a synthetic PNG');
  try {
    check((await call('/admin/api/gallery')).json?.items?.some((i) => i.id === id && i.status === 'draft'), 'owner list shows the draft');
    check((await call(`/admin/api/gallery/${id}/image`)).type === 'image/png', 'owner preview serves the draft image');
    check((await call(`/api/gallery/${id}/image`)).status === 404, 'draft is not public');
    check(!(await call('/api/gallery')).json?.items?.some((i) => i.id === id), 'public list omits the draft');
    await page.goto(BASE + '/admin/'); await page.locator('[data-tab="gallery"]').click(); await page.getByText('Draft (not on the website)').first().waitFor();
    await page.screenshot({ path: 'staging-smoke-out/admin-photos-390.png', fullPage: true });
    const pub = await call(`/admin/api/gallery/${id}`, 'PUT', { ...adm, 'Content-Type': 'application/json' }); // empty body must be refused
    check(pub.status === 400, 'publish with invalid input is refused');
    const publish = () => page.evaluate(async ([p, h]) => { const r = await fetch(p, { method: 'PUT', headers: { ...h, 'Content-Type': 'application/json' }, body: JSON.stringify({ category: 'vintage', alt: 'Synthetic test picture, to be removed', status: 'published' }) }); return { s: r.status, j: await r.json() }; }, [`/admin/api/gallery/${id}`, adm]);
    const ok = await publish();
    check(ok.s === 200, `published (site rebuild: ${ok.j.rebuild})`);
    check((await call('/api/gallery')).json?.items?.some((i) => i.id === id && i.category === 'vintage'), 'public list now shows it');
    check((await call(`/api/gallery/${id}/image`)).type === 'image/png', 'public image serves');
    const item = async () => (await call('/admin/api/gallery')).json?.items?.find((i) => i.id === id), pubImage = async () => (await call(`/api/gallery/${id}/image`)).status;
    check((await call(`/admin/api/gallery/${id}/image`, 'PUT', {}, 200)).status === 403 && (await item())?.width === 160, 'replacement without the admin header is refused, photo unchanged');
    const rep = await call(`/admin/api/gallery/${id}/image`, 'PUT', adm, 200), replaced = await item();
    check(rep.status === 200 && replaced?.status === 'draft' && replaced.width === 200 && await pubImage() === 404, 'replacing a published photo returns it to draft until reviewed again');
    const corrupt = await call(`/admin/api/gallery/${id}/image`, 'PUT', adm, 'not an image'), kept = await item();
    check(corrupt.status === 400 && kept?.width === 200 && (await call(`/admin/api/gallery/${id}/image`)).type === 'image/png', 'corrupt replacement is refused and the previous photo is kept');
    check((await publish()).s === 200 && await pubImage() === 200, 'reviewed replacement is published again');
  } finally {
    const del = await call(`/admin/api/gallery/${id}`, 'DELETE', adm);
    check(del.status === 200, 'synthetic picture removed');
    check((await call(`/admin/api/gallery/${id}/image`)).status === 404 && !(await call('/admin/api/gallery')).json?.items?.some((i) => i.id === id), 'removed picture is gone from the owner list and storage');
    check((await call(`/api/gallery/${id}/image`)).status === 404 && !(await call('/api/gallery')).json?.items?.some((i) => i.id === id), 'removed picture is gone from public routes');
  }
} finally { await ctx.close(); }
if (failed) { console.error(`${failed} check(s) failed`); process.exit(1); } console.log('Staging gallery workflow passed');
