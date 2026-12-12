// Enquiry draft kept for this browser tab only (sessionStorage): the enquiry and gallery are separate pages, so a normal visit to the
// inspiration pages reloads the form. Holds the typed answers and the ids of photos already uploaded privately; never tokens, never
// image bytes in storage. Photo previews (the already shrunk JPEG the customer chose) live in IndexedDB under the attachment id.
// Bounded: dropped after 2 hours idle, photo ids after 55 minutes (the upload session lasts one hour), removed on send or explicit reset.
export const FIELDS = ['date', 'size', 'serv', 'servings', 'flavour', 'theme', 'notes', 'name', 'contact'] as const;
export interface Draft { v: 1; savedAt: number; sessionAt: number | null; sid: string; kind: string; ack: boolean; f: Record<(typeof FIELDS)[number], string>; photos: string[] }
const KEY = 'cakeopedia-enquiry-draft', IDLE_MS = 2 * 3600_000, PHOTO_MS = 55 * 60_000;
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Strict parse: anything unexpected, expired or tampered with is treated as no draft. Expired photo ids are dropped, the answers kept. */
export function parseDraft(raw: string | null, now = Date.now()): Draft | null {
  try {
    const d = JSON.parse(raw ?? 'null');
    if (!d || d.v !== 1 || !Number.isFinite(d.savedAt) || now - d.savedAt > IDLE_MS || d.savedAt > now + 60_000 || typeof d.sid !== 'string' || !uuid.test(d.sid)) return null;
    if (!['email', 'phone', 'instagram'].includes(d.kind) || typeof d.ack !== 'boolean' || !d.f || typeof d.f !== 'object') return null;
    const f = {} as Draft['f'];
    for (const k of FIELDS) { const v = d.f[k]; if (typeof v !== 'string' || v.length > 2000) return null; f[k] = v; }
    const ids = Array.isArray(d.photos) ? d.photos : null;
    if (!ids || ids.length > 3 || ids.some((i: unknown) => typeof i !== 'string' || !uuid.test(i))) return null;
    const sessionAt = typeof d.sessionAt === 'number' ? d.sessionAt : null;
    const fresh = sessionAt !== null && now - sessionAt <= PHOTO_MS;
    return { v: 1, savedAt: d.savedAt, sessionAt: fresh ? sessionAt : null, sid: d.sid, kind: d.kind, ack: d.ack, f, photos: fresh ? ids : [] };
  } catch { return null; }
}
export const loadDraft = (): Draft | null => { try { return parseDraft(sessionStorage.getItem(KEY)); } catch { return null; } };
export const saveDraft = (d: Omit<Draft, 'v' | 'savedAt'>) => { try { sessionStorage.setItem(KEY, JSON.stringify({ v: 1, savedAt: Date.now(), ...d })); } catch { /* storage unavailable: the form still works, it just cannot be recovered */ } };
/** Removes this tab's draft and only its own previews (`ids`): IndexedDB is shared by every tab, so a store-wide clear would wipe another tab's photos. */
export const clearDraft = (ids: string[] = []) => { try { sessionStorage.removeItem(KEY); } catch { /* nothing to clear */ } void clearThumbs(ids); };

// ---- previews of uploaded photos (IndexedDB; failure only means a plain "Photo added" tile)
const open = () => new Promise<IDBDatabase>((ok, no) => { const r = indexedDB.open('cakeopedia-enquiry', 1); r.onupgradeneeded = () => r.result.createObjectStore('thumbs'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const run = async <T>(mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>): Promise<T | undefined> => {
  try { const db = await open(); try { return await new Promise<T>((ok, no) => { const r = f(db.transaction('thumbs', mode).objectStore('thumbs')); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }); } finally { db.close(); } } catch { return undefined; }
};
// Stored as bytes plus type (not a Blob): WebKit is unreliable at persisting Blob objects.
// `at` bounds retention: IndexedDB outlives the tab, so a preview older than the upload session (PHOTO_MS) is useless and is removed.
type Thumb = { type: string; bytes: ArrayBuffer; at?: number };
export const thumbFresh = (t: Thumb | undefined, now = Date.now()): t is Thumb => !!t && t.bytes instanceof ArrayBuffer && typeof t.at === 'number' && t.at <= now + 60_000 && now - t.at <= PHOTO_MS;
export const putThumb = async (id: string, blob: Blob) => { const bytes = await blob.arrayBuffer(); await run('readwrite', (st) => st.put({ type: blob.type, bytes, at: Date.now() }, id)); };
export const getThumb = async (id: string) => { const r = await run<Thumb | undefined>('readonly', (st) => st.get(id)); if (thumbFresh(r)) return new Blob([r.bytes], { type: r.type }); if (r) void delThumb(id); return undefined; };
export const delThumb = (id: string) => run('readwrite', (s) => s.delete(id));
export const clearThumbs = async (ids: string[]) => { for (const id of ids) await delThumb(id); };
/** Drops every expired, malformed or future-dated preview; other tabs' fresh previews stay. Run once when the enquiry page loads. */
export const sweepThumbs = async () => {
  try { const db = await open(); try { await new Promise<void>((ok, no) => { const tx = db.transaction('thumbs', 'readwrite'), c = tx.objectStore('thumbs').openCursor(); c.onsuccess = () => { const cur = c.result; if (!cur) return; if (!thumbFresh(cur.value)) cur.delete(); cur.continue(); }; tx.oncomplete = () => ok(); tx.onerror = tx.onabort = () => no(tx.error); }); } finally { db.close(); } } catch { /* storage denied: nothing to sweep */ }
};
