import { authorize, type AccessConfig } from './auth.ts';
import { CURRENT, OUTCOME, OUTCOMES, changed, isStatus, out, readBounded, uuid, type AdminDb, type Status } from './admin-common.ts';
import { routeCatalogue } from './catalogue.ts';
import { routeGallery, type GalleryBucket } from './gallery.ts';
import { collectHealth, reconcileStorage, type StorageBucket } from './health.ts';
import { routeCommunications, type MailTransport } from './communications.ts';
import { routeErase } from './erase.ts';
import { routeMenu } from './menu.ts';
import { CONFIRM_OK, confirmBlocker, orderSummary, routeOrders } from './orders.ts';

// Private owner API entry. Authorises once per request, then routes. Responses are never cacheable;
// list pagination is keyset-based and bounded.
export type InboxDb = AdminDb;
export { STATUSES } from './admin-common.ts';
export interface PrivateBucket { get(key: string): Promise<{ body: ReadableStream } | null> }

export async function handleInbox(request: Request, db: AdminDb, cfg: AccessConfig, now: () => number = Date.now, bucket?: PrivateBucket & { delete?(key: string): Promise<void> }, rebuild?: () => Promise<boolean>, mail?: MailTransport, galleryBucket?: GalleryBucket): Promise<Response> {
  const op = await authorize(request, cfg);
  if (!op.ok) return op.response;
  const url = new URL(request.url);
  try {
    if (url.pathname === '/admin/api/health' && request.method === 'GET') {
      const report = await collectHealth(db, now());
      return out(report.missingTables.length ? 503 : 200, report); // counts and ages only; missing schema is not healthy
    }
    if (url.pathname === '/admin/api/health/storage' && request.method === 'GET') { // bucket vs uploads table; counts and random object keys only
      const listable = bucket as unknown as Partial<StorageBucket> | undefined;
      if (!listable?.list) return out(503, { error: 'storage_not_listable' });
      try { return out(200, await reconcileStorage(db, listable as StorageBucket)); } catch (e) { return out(502, { error: e instanceof Error && e.message.startsWith('storage_') ? e.message : 'storage_check_failed' }); }
    }
    const order = await routeOrders(request, db, op.email, now, url);
    if (order) return order;
    const comms = await routeCommunications(request, db, op.email, now, url, mail);
    if (comms) return comms;
    const menu = await routeMenu(request, db, now, url);
    if (menu) return menu;
    const erase = await routeErase(request, db, op.email, now, url, bucket?.delete ? { delete: (k) => bucket.delete!(k) } : undefined);
    if (erase) return erase;
    const gallery = await routeGallery(request, db, galleryBucket, now, url, rebuild);
    if (gallery) return gallery;
    const catalogue = await routeCatalogue(request, db, op.email, now, url, rebuild);
    if (catalogue) return catalogue;
    const pic = url.pathname.match(/^\/admin\/api\/uploads\/([^/]+)$/);
    if (pic) { // authorised read of a customer's private inspiration picture (attached ones only)
      if (request.method !== 'GET') return new Response(null, { status: 405 });
      if (!bucket || !uuid.test(pic[1]!)) return out(404, { error: 'not_found' });
      const meta = await db.prepare('SELECT object_key AS key, content_type AS type FROM uploads WHERE id = ? AND enquiry_id IS NOT NULL AND deleted_at IS NULL').bind(pic[1]!.toLowerCase()).first<{ key: string; type: string }>();
      const object = meta && await bucket.get(meta.key);
      if (!meta || !object) return out(404, { error: 'not_found' });
      return new Response(object.body, { headers: { 'Content-Type': meta.type, 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'; sandbox", 'Content-Disposition': 'inline; filename="inspiration"' } });
    }
    const path = url.pathname.replace(/^\/admin\/api\/enquiries/, '');
    if (path === '' && request.method === 'GET') {
      const status = url.searchParams.get('status');
      if (status && !isStatus(status)) return out(400, { error: 'invalid_input' });
      const limitParam = url.searchParams.get('limit');
      const requestedLimit = limitParam === null ? 25 : Number(limitParam);
      const atParam = url.searchParams.get('beforeAt'), idParam = url.searchParams.get('beforeId');
      const beforeAt = atParam === null ? Number.MAX_SAFE_INTEGER : Number(atParam);
      const beforeId = idParam ?? '￿';
      if ((limitParam !== null && !/^\d+$/.test(limitParam)) || !Number.isSafeInteger(requestedLimit) || requestedLimit < 1 ||
          (atParam === null) !== (idParam === null) || (atParam !== null && !/^\d+$/.test(atParam)) ||
          !Number.isSafeInteger(beforeAt) || beforeAt < 0 || (idParam !== null && !uuid.test(idParam))) return out(400, { error: 'invalid_input' });
      const limit = Math.min(requestedLimit, 50);
      const { results } = await db.prepare(`SELECT * FROM (SELECT e.id, e.public_reference AS reference, e.created_at AS createdAt,
          json_extract(e.payload_json, '$.name') AS name, json_extract(e.payload_json, '$.occasion') AS occasion, json_extract(e.payload_json, '$.theme') AS theme,
          json_extract(e.payload_json, '$.eventDate') AS eventDate, ${CURRENT} AS status, ${OUTCOME} AS outcome,
          (SELECT count(*) FROM uploads u WHERE u.enquiry_id = e.id) AS pictures
        FROM enquiries e WHERE (e.created_at < ? OR (e.created_at = ? AND e.id < ?))) WHERE (? IS NULL OR status = ?)
        ORDER BY createdAt DESC, id DESC LIMIT ?`).bind(beforeAt, beforeAt, beforeId, status, status, limit + 1).all<{ id: string; createdAt: number }>();
      const page = results.slice(0, limit), last = page[page.length - 1];
      return out(200, { items: page, next: results.length > limit && last ? { beforeAt: last.createdAt, beforeId: last.id } : null });
    }
    const m = path.match(/^\/([^/]+)(\/status)?$/);
    const id = m?.[1];
    if (!m || !id || !uuid.test(id)) return out(404, { error: 'not_found' });
    const row = await db.prepare(`SELECT e.id, e.public_reference AS reference, e.created_at AS createdAt, e.payload_json AS payload, ${CURRENT} AS status, ${OUTCOME} AS outcome FROM enquiries e WHERE e.id = ?`)
      .bind(id).first<{ id: string; payload: string; status: Status }>();
    if (!row) return out(404, { error: 'not_found' });
    if (!m[2] && request.method === 'GET') {
      const atParam = url.searchParams.get('eventsBeforeAt'), rowParam = url.searchParams.get('eventsBeforeRow');
      const beforeAt = atParam === null ? Number.MAX_SAFE_INTEGER : Number(atParam);
      const beforeRow = rowParam === null ? Number.MAX_SAFE_INTEGER : Number(rowParam);
      if ((atParam === null) !== (rowParam === null) || atParam === '' || rowParam === '' || !Number.isSafeInteger(beforeAt) || beforeAt < 0 || !Number.isSafeInteger(beforeRow) || beforeRow < 1) return out(400, { error: 'invalid_input' });
      // Latest 50, displayed chronologically. rowid breaks timestamp ties without
      // skipping corrections made within the same millisecond; every page stays scoped to this enquiry.
      const events = await db.prepare(`SELECT rowid AS cursorRow, status, outcome, created_at AS at, actor, note FROM enquiry_events
        WHERE enquiry_id = ? AND (created_at, rowid) < (?, ?)
        ORDER BY created_at DESC, rowid DESC LIMIT 51`).bind(id, beforeAt, beforeRow).all<{ cursorRow: number; status: string; outcome: string | null; at: number; actor: string; note: string | null }>();
      const page = events.results.slice(0, 50), oldest = page.at(-1);
      const eventsNext = events.results.length > 50 && oldest ? { beforeAt: oldest.at, beforeRow: oldest.cursorRow } : null;
      const pictures = await db.prepare('SELECT id, content_type AS type, bytes FROM uploads WHERE enquiry_id = ? ORDER BY created_at').bind(id).all();
      return out(200, { ...row, payload: JSON.parse(row.payload), events: page.reverse().map(({ cursorRow: _cursor, ...event }) => event), eventsNext, pictures: pictures.results, order: await orderSummary(db, id) });
    }
    if (m[2] && request.method === 'POST') {
      let body: unknown;
      try { const raw = await readBounded(request, 16_384); if (raw === null) return out(413, { error: 'too_large' }); body = JSON.parse(raw); } catch { return out(400, { error: 'invalid_input' }); }
      const b = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>;
      const note = b.note ?? null;
      if (!isStatus(b.status) || !isStatus(b.expected) || (note !== null && (typeof note !== 'string' || note.length > 1000))) return out(400, { error: 'invalid_input' });
      const outcome = (b.outcome ?? null) as string | null; // only a close may say how it ended
      if (outcome !== null && (b.status !== 'closed' || !(OUTCOMES as readonly unknown[]).includes(outcome))) return out(400, { error: 'invalid_input' });
      if (b.expected !== row.status) return out(409, { error: 'status_changed', current: row.status }); // optimistic concurrency
      if (b.status === row.status) return out(400, { error: 'no_change' });
      // Compare-and-set in one statement: the event is written only if the status is still what the owner saw and,
      // for confirmation, the quote and owner-recorded deposit still hold at that instant (never inferred from a payment).
      const eid = crypto.randomUUID();
      const ins = await db.prepare(`INSERT INTO enquiry_events (id, enquiry_id, status, created_at, actor, note, outcome)
        SELECT ?1, e.id, ?2, ?3, ?4, ?5, ?8 FROM enquiries e WHERE e.id = ?6 AND ${CURRENT} = ?7 AND json_extract(e.payload_json, '$.erased') IS NULL
        AND NOT EXISTS (SELECT 1 FROM uploads u WHERE u.enquiry_id = e.id AND u.deleted_at IS NOT NULL)
        AND (?2 <> 'confirmed' OR (${CONFIRM_OK('e.id')}))`)
        .bind(eid, b.status, now(), op.email, note, id, b.expected, outcome).run();
      if (!changed(ins)) {
        const now2 = await db.prepare(`SELECT ${CURRENT} AS s, json_extract(e.payload_json, '$.erased') AS erased,
          EXISTS (SELECT 1 FROM uploads u WHERE u.enquiry_id=e.id AND u.deleted_at IS NOT NULL) AS erasing FROM enquiries e WHERE e.id = ?`).bind(id).first<{ s: Status; erased: number|null; erasing: number }>();
        if (now2?.erased === 1) return out(409,{error:'enquiry_erased'});
        if (now2?.erasing === 1) return out(409,{error:'erasure_in_progress'});
        if (now2?.s !== b.expected) return out(409, { error: 'status_changed', current: now2?.s });
        return out(409, { error: await confirmBlocker(db, id) ?? 'status_changed' });
      }
      return out(200, { status: b.status, outcome });
    }
    return new Response(null, { status: 405, headers: { 'Cache-Control': 'no-store' } });
  } catch { return out(503, { error: 'unavailable' }); }
}
