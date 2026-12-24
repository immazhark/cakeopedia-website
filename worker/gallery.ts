import { inspectImage, LIMITS, RejectedImage } from './image.ts';
import { changed, out, readBounded, type AdminDb } from './admin-common.ts';

// Public gallery photographs managed by the owner. Bytes live in their own bucket (GALLERY), never in the private customer-upload bucket.
// Photographs go live only after the owner publishes and the static site rebuilds, so a failed update keeps the last published site.
export interface GalleryBucket {
  get(key: string): Promise<{ body: ReadableStream } | null>;
  put(key: string, value: Uint8Array, options?: { httpMetadata?: { contentType: string } }): Promise<unknown>;
  delete(key: string): Promise<void>;
}
export const CATEGORIES = ['floral', 'custom-theme', 'vintage'] as const;
const key = (id: string) => `gallery/${id}`;
const ID = /^g-[0-9a-f]{8}$/;
type Row = { id: string; category: string; alt: string; status: string; contentType: string; width: number; height: number; updatedAt: string };
const COLS = 'id, category, alt, status, content_type AS contentType, width, height, updated_at AS updatedAt';

async function readImage(request: Request): Promise<Uint8Array | null> {
  const declared = Number(request.headers.get('Content-Length') ?? NaN);
  if (!Number.isFinite(declared) || declared < 1 || declared > LIMITS.bytes) return null;
  const reader = request.body?.getReader(); if (!reader) return null;
  const chunks: Uint8Array[] = []; let total = 0;
  for (;;) {
    const { done, value } = await reader.read(); if (done) break;
    total += value.byteLength;
    if (total > LIMITS.bytes) { await reader.cancel().catch(() => undefined); return null; }
    chunks.push(value);
  }
  const all = new Uint8Array(total); let o = 0; for (const c of chunks) { all.set(c, o); o += c.byteLength; }
  return all;
}
const text = (v: unknown, min: number, max: number) => typeof v === 'string' && v.trim().length >= min && v.length <= max && !/[\u0000-\u001f\u007f]/u.test(v) ? v.trim() : null;
const category = (v: unknown) => (CATEGORIES as readonly string[]).includes(v as string) ? (v as string) : null;
async function clean(request: Request) {
  const raw = await readImage(request);
  if (!raw) return null;
  try { return inspectImage(raw); } catch (e) { if (e instanceof RejectedImage) return null; throw e; }
}
async function rebuildNote(rebuild?: () => Promise<boolean>) { return rebuild ? ((await rebuild().catch(() => false)) ? 'requested' : 'failed') : 'not_configured'; }

const MAX_ITEMS = 300;
export async function routeGallery(request: Request, db: AdminDb, bucket: GalleryBucket | undefined, now: () => number, url: URL, rebuild?: () => Promise<boolean>): Promise<Response | null> {
  const p = url.pathname, m = request.method;
  if (p !== '/admin/api/gallery' && !p.startsWith('/admin/api/gallery/')) return null;
  if (!bucket) return out(503, { error: 'gallery_storage_not_configured' });
  const at = new Date(now()).toISOString();
  if (p === '/admin/api/gallery' && m === 'GET') {
    const { results } = await db.prepare(`SELECT ${COLS} FROM gallery_items ORDER BY created_at DESC, id`).all<Row>();
    return out(200, { items: results });
  }
  if (p === '/admin/api/gallery' && m === 'POST') { // raw image body; category and alt text in the query string; always starts as a draft
    const cat = category(url.searchParams.get('category')), alt = text(url.searchParams.get('alt'), 5, 300);
    if (!cat || !alt) return out(400, { error: 'invalid_input' });
    const img = await clean(request);
    if (!img) return out(400, { error: 'invalid_image' });
    const id = `g-${Array.from(crypto.getRandomValues(new Uint8Array(4)), (b) => b.toString(16).padStart(2, '0')).join('')}`;
    // Row first, with the cap inside the same statement, so concurrent uploads cannot pass a stale count (bounds the public list and the build-time pull).
    // A colliding id fails here, before the object write could overwrite another photo.
    const taken = await db.prepare(`INSERT INTO gallery_items (id, category, alt, status, content_type, width, height, created_at, updated_at) SELECT ?1, ?2, ?3, 'draft', ?4, ?5, ?6, ?7, ?7 WHERE (SELECT COUNT(*) FROM gallery_items) < ?8`).bind(id, cat, alt, img.type, img.width, img.height, at, MAX_ITEMS).run();
    if (!changed(taken)) return out(409, { error: 'gallery_full' });
    try { await bucket.put(key(id), img.bytes, { httpMetadata: { contentType: img.type } }); }
    catch (e) { await db.prepare('DELETE FROM gallery_items WHERE id = ?').bind(id).run().catch(() => undefined); throw e; } // a draft row with no object would show a broken preview
    return out(201, { id });
  }
  const one = p.match(/^\/admin\/api\/gallery\/(g-[0-9a-f]{8})(\/image)?$/);
  if (!one || !ID.test(one[1]!)) return out(404, { error: 'not_found' });
  const id = one[1]!;
  if (one[2]) {
    if (m === 'GET') { // owner preview, drafts included
      const meta = await db.prepare('SELECT content_type AS t FROM gallery_items WHERE id = ?').bind(id).first<{ t: string }>();
      const obj = meta && await bucket.get(key(id));
      if (!meta || !obj) return out(404, { error: 'not_found' });
      return new Response(obj.body, { headers: { 'Content-Type': meta.t, 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'; sandbox" } });
    }
    if (m === 'PUT') { // replace the photograph: it returns to draft so the owner previews it before it replaces the live one
      const img = await clean(request);
      if (!img) return out(400, { error: 'invalid_image' });
      // Unpublish before the bytes change, so the public route never serves an unreviewed photo.
      if (!changed(await db.prepare(`UPDATE gallery_items SET status = 'draft', updated_at = ? WHERE id = ?`).bind(at, id).run())) return out(404, { error: 'not_found' });
      await bucket.put(key(id), img.bytes, { httpMetadata: { contentType: img.type } });
      if (!changed(await db.prepare(`UPDATE gallery_items SET content_type = ?, width = ?, height = ?, status = 'draft', updated_at = ? WHERE id = ?`).bind(img.type, img.width, img.height, at, id).run())) {
        await bucket.delete(key(id)).catch(() => undefined); // the photo was removed while this upload ran: leave no orphaned object
        return out(404, { error: 'not_found' });
      }
      return out(200, { id });
    }
    return out(405, { error: 'method_not_allowed' });
  }
  if (m === 'PUT') { // category, alt text and publication; a change to anything public asks the site to rebuild
    let b: unknown; try { b = JSON.parse((await readBounded(request, 4096)) ?? ''); } catch { return out(400, { error: 'invalid_input' }); }
    const r = (b && typeof b === 'object' ? b : {}) as Record<string, unknown>;
    const cat = category(r.category), alt = text(r.alt, 5, 300), status = r.status === 'draft' || r.status === 'published' ? r.status : null;
    if (!cat || !alt || !status) return out(400, { error: 'invalid_input' });
    const before = await db.prepare('SELECT status FROM gallery_items WHERE id = ?').bind(id).first<{ status: string }>();
    if (!before) return out(404, { error: 'not_found' });
    await db.prepare('UPDATE gallery_items SET category = ?, alt = ?, status = ?, updated_at = ? WHERE id = ?').bind(cat, alt, status, at, id).run();
    return out(200, { id, rebuild: before.status === 'published' || status === 'published' ? await rebuildNote(rebuild) : 'not_needed' });
  }
  if (m === 'DELETE') {
    const row = await db.prepare('SELECT status FROM gallery_items WHERE id = ?').bind(id).first<{ status: string }>();
    if (!row) return out(404, { error: 'not_found' });
    await bucket.delete(key(id)); // object first: a failure leaves the row, so the owner can retry; nothing is left public without its record
    if (!changed(await db.prepare('DELETE FROM gallery_items WHERE id = ?').bind(id).run())) return out(409, { error: 'gallery_changed' });
    return out(200, { id, rebuild: row.status === 'published' ? await rebuildNote(rebuild) : 'not_needed' });
  }
  return out(405, { error: 'method_not_allowed' });
}

/** GET /api/gallery (published list) and GET /api/gallery/<id>/image (published only). Public by design; drafts are unreachable here. */
export async function handlePublicGallery(request: Request, db: AdminDb, bucket: GalleryBucket | undefined, path: string): Promise<Response> {
  if (request.method !== 'GET') return new Response(null, { status: 405, headers: { Allow: 'GET' } });
  if (!bucket) return out(503, { error: 'gallery_unavailable' });
  const headers = { 'Cache-Control': 'public, max-age=60', 'X-Content-Type-Options': 'nosniff' };
  if (path === '/api/gallery') {
    const { results } = await db.prepare(`SELECT id, category, alt, width, height FROM gallery_items WHERE status = 'published' ORDER BY created_at, id`).all<Omit<Row, 'status' | 'contentType' | 'updatedAt'>>();
    return Response.json({ items: results }, { headers });
  }
  const m = path.match(/^\/api\/gallery\/(g-[0-9a-f]{8})\/image$/);
  const meta = m && await db.prepare(`SELECT content_type AS t FROM gallery_items WHERE id = ? AND status = 'published'`).bind(m[1]!).first<{ t: string }>();
  const obj = meta && await bucket.get(key(m![1]!));
  if (!meta || !obj) return out(404, { error: 'not_found' });
  return new Response(obj.body, { headers: { ...headers, 'Content-Type': meta.t } });
}
