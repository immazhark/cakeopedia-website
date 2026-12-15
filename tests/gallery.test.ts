import assert from 'node:assert/strict';
import { before, after, test } from 'node:test';
import { readFile } from 'node:fs/promises';
import { Miniflare } from 'miniflare';
import sharp from 'sharp';
import { routeGallery, handlePublicGallery, type GalleryBucket } from '../worker/gallery.ts';

let mf: Miniflare, db: Awaited<ReturnType<Miniflare['getD1Database']>>;
const origin = 'https://synthetic.example.invalid', now = () => Date.UTC(2026, 11, 9, 12);
const store = new Map<string, Uint8Array>();
const bucket: GalleryBucket = {
  async get(k) { const v = store.get(k); return v ? { body: new Response(v as BodyInit).body! } : null; },
  async put(k, v) { store.set(k, v); },
  async delete(k) { store.delete(k); },
};
before(async () => {
  mf = new Miniflare({ modules: true, script: 'export default { fetch() { return new Response("t"); } }', compatibilityDate: '2026-07-30', d1Databases: ['DB'] });
  db = await mf.getD1Database('DB');
  const sql = (await readFile(new URL('../migrations/0023_gallery.sql', import.meta.url), 'utf8')).replace(/^--.*$/gm, '');
  await db.batch(sql.split(';').map((s) => s.trim()).filter(Boolean).map((s) => db.prepare(s)));
});
after(async () => { await mf?.dispose(); });
const png = async () => new Uint8Array(await sharp({ create: { width: 64, height: 48, channels: 3, background: '#cc8899' } }).png().toBuffer());
const admin = async (path: string, method: string, body?: BodyInit, b: GalleryBucket | undefined = bucket, rebuild?: () => Promise<boolean>) => {
  const url = new URL('/admin/api/gallery' + path, origin);
  const headers: Record<string, string> = body instanceof Uint8Array ? { 'Content-Length': String(body.length), 'Content-Type': 'image/png' } : { 'Content-Type': 'application/json' };
  return (await routeGallery(new Request(url, { method, headers, ...(body ? { body } : {}) }), db as never, b, now, url, rebuild))!;
};
const pub = (path: string) => handlePublicGallery(new Request(new URL(path, origin)), db as never, bucket, path);
const q = '?category=floral&alt=' + encodeURIComponent('Pink roses on a white cake');

test('add, preview, publish, replace, unpublish and remove; drafts never reach the public routes', async () => {
  const add = await admin(q, 'POST', await png());
  assert.equal(add.status, 201);
  const { id } = await add.json() as { id: string };
  assert.ok(store.has(`gallery/${id}`));
  assert.deepEqual((await (await pub('/api/gallery')).json() as { items: unknown[] }).items, []);
  assert.equal((await pub(`/api/gallery/${id}/image`)).status, 404);
  assert.equal((await admin(`/${id}/image`, 'GET')).status, 200); // owner preview works on a draft
  let hook = 0;
  const publish = await admin(`/${id}`, 'PUT', JSON.stringify({ category: 'vintage', alt: 'Pink roses on a white cake', status: 'published' }), bucket, async () => { hook++; return true; });
  assert.deepEqual(await publish.json(), { id, rebuild: 'requested' }); assert.equal(hook, 1);
  const list = await (await pub('/api/gallery')).json() as { items: { id: string; category: string; width: number }[] };
  assert.deepEqual(list.items.map((i) => [i.id, i.category, i.width]), [[id, 'vintage', 64]]);
  assert.equal((await pub(`/api/gallery/${id}/image`)).headers.get('Content-Type'), 'image/png');
  assert.equal((await admin(`/${id}/image`, 'PUT', await png())).status, 200); // replacing returns it to draft
  assert.equal((await pub(`/api/gallery/${id}/image`)).status, 404);
  assert.equal((await admin(`/${id}`, 'DELETE')).status, 200);
  assert.equal(store.has(`gallery/${id}`), false);
  assert.equal((await admin(`/${id}`, 'DELETE')).status, 404);
});
test('invalid input is rejected and stores nothing', async () => {
  const before = store.size;
  assert.equal((await admin('?category=cakes&alt=Pink%20roses', 'POST', await png())).status, 400); // unknown category
  assert.equal((await admin('?category=floral&alt=x', 'POST', await png())).status, 400);          // alt text too short
  assert.equal((await admin(q, 'POST', new TextEncoder().encode('<svg onload=alert(1)></svg>'))).status, 400); // not a supported image
  assert.equal((await admin(q, 'POST', new Uint8Array(5 * 1024 * 1024 + 1))).status, 400);         // over the size limit
  assert.equal((await admin('/g-00000000', 'PUT', JSON.stringify({ category: 'floral', alt: 'Pink roses', status: 'published' }))).status, 404);
  assert.equal((await admin('/not-an-id', 'GET')).status, 404);
  assert.equal(store.size, before);
});
test('without the gallery bucket the admin answers 503 and non-gallery paths fall through', async () => {
  const gurl = new URL('/admin/api/gallery', origin);
  assert.equal((await routeGallery(new Request(gurl), db as never, undefined, now, gurl))!.status, 503);
  const url = new URL('/admin/api/catalogue', origin);
  assert.equal(await routeGallery(new Request(url), db as never, bucket, now, url), null);
});

test('the gallery refuses new photos beyond the cap', async () => {
  const { n } = (await db.prepare('SELECT COUNT(*) AS n FROM gallery_items').first<{ n: number }>())!;
  await db.batch(Array.from({ length: 300 - n }, (_, i) => db.prepare("INSERT INTO gallery_items (id, category, alt, status, content_type, width, height, created_at, updated_at) VALUES (?1, 'floral', 'Filler photo text', 'draft', 'image/png', 1, 1, 'x', 'x')").bind(`g-ffff${i.toString(16).padStart(4, '0')}`)));
  const r = await admin(q, 'POST', await png());
  assert.equal(r.status, 409); assert.deepEqual(await r.json(), { error: 'gallery_full' });
});

test('concurrent uploads at 299 rows cannot exceed the cap and leave no orphaned objects', async () => {
  await db.prepare("DELETE FROM gallery_items WHERE id = (SELECT id FROM gallery_items ORDER BY id LIMIT 1)").run(); // 300 -> 299
  store.clear();
  const bodies = await Promise.all(Array.from({ length: 5 }, png));
  const results = await Promise.all(bodies.map((b) => admin(q, 'POST', b)));
  const statuses = results.map((r) => r.status).sort();
  assert.deepEqual(statuses, [201, 409, 409, 409, 409]);
  assert.equal((await db.prepare('SELECT COUNT(*) AS n FROM gallery_items').first<{ n: number }>())!.n, 300);
  assert.equal(store.size, 1); // rejected requests stored no object
});
test('a failed object write removes its row, so the cap is not consumed', async () => {
  await db.prepare("DELETE FROM gallery_items WHERE id = (SELECT id FROM gallery_items ORDER BY id LIMIT 1)").run();
  const failing: GalleryBucket = { ...bucket, async put() { throw new Error('r2 down'); } };
  await assert.rejects(admin(q, 'POST', await png(), failing));
  assert.equal((await db.prepare('SELECT COUNT(*) AS n FROM gallery_items').first<{ n: number }>())!.n, 299);
});

test('replacing a published photo takes it off the public route before the new bytes are written', async () => {
  const { id } = await (await admin(q, 'POST', await png())).json() as { id: string };
  await admin(`/${id}`, 'PUT', JSON.stringify({ category: 'floral', alt: 'Pink roses on a white cake', status: 'published' }), bucket, async () => true);
  let publicAtWrite: number | undefined;
  const watching: GalleryBucket = { ...bucket, async put(k, v, o) { publicAtWrite = (await pub(`/api/gallery/${id}/image`)).status; return bucket.put(k, v, o); } };
  assert.equal((await admin(`/${id}/image`, 'PUT', await png(), watching)).status, 200);
  assert.equal(publicAtWrite, 404);
  assert.equal((await admin(`/${id}`, 'DELETE')).status, 200);
});
