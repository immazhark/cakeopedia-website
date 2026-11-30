import { defaultCatalogue, parseCatalogue } from '../src/data/catalogue.ts';
import { changed, out, readBounded, type AdminDb } from './admin-common.ts';

// Owner catalogue: edit draft -> publish (append-only snapshot) -> optional rollback. Every transition is one conditional statement,
// so concurrent owners or retries cannot publish a half-edited or stale draft.
const MAX_BODY = 65_536;
async function read(request: Request): Promise<Record<string, unknown> | null | 'too_large'> {
  try {
    const raw = await readBounded(request, MAX_BODY); if (raw === null) return 'too_large';
    const b = JSON.parse(raw); return b && typeof b === 'object' && !Array.isArray(b) ? b : null;
  } catch { return null; }
}
const positive = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 1;
// Drafts saved before a field existed are shown with the confirmed seed value for it, so the owner editor never meets a missing price.
const tolerant = (json: string) => { const raw = JSON.parse(json); try { return parseCatalogue(raw); } catch { return raw; } };
const latest = (db: AdminDb) => db.prepare('SELECT version, published_at AS publishedAt, source, draft_revision AS draftRevision FROM catalogue_published ORDER BY version DESC LIMIT 1').first<{ version: number; publishedAt: string; source: string; draftRevision: number | null }>();
const rebuildState = (db: AdminDb, version: number) => db.prepare('SELECT status, attempts, updated_at AS updatedAt FROM catalogue_rebuilds WHERE version = ?').bind(version).first<{ status: string; attempts: number; updatedAt: string }>();
/** Ask for a site rebuild and store the outcome (attempts count every call). A hook that throws or answers non-2xx is "failed". */
async function requestRebuild(db: AdminDb, version: number, at: string, rebuild?: () => Promise<boolean>) {
  const status = rebuild ? ((await rebuild().catch(() => false)) ? 'requested' : 'failed') : 'not_configured';
  await db.prepare('INSERT INTO catalogue_rebuilds (version, status, attempts, updated_at) VALUES (?1, ?2, 1, ?3) ON CONFLICT(version) DO UPDATE SET status = ?2, attempts = attempts + 1, updated_at = ?3').bind(version, status, at).run();
  return status;
}

export async function routeCatalogue(request: Request, db: AdminDb, actor: string, now: () => number, url: URL, rebuild?: () => Promise<boolean>): Promise<Response | null> {
  const p = url.pathname, m = request.method;
  if (p === '/admin/api/catalogue' && m === 'GET') {
    const d = await db.prepare('SELECT revision, updated_at AS updatedAt, data_json AS d FROM catalogue_draft WHERE id = 1').first<{ revision: number; updatedAt: string; d: string }>();
    return out(200, { draft: d ? { revision: d.revision, updatedAt: d.updatedAt, catalogue: tolerant(d.d) } : { revision: 0, updatedAt: null, catalogue: defaultCatalogue }, published: await latest(db).then(async (v) => v && { ...v, rebuild: await rebuildState(db, v.version) }) });
  }
  if (p === '/admin/api/catalogue' && m === 'PUT') {
    const b = await read(request); if (b === 'too_large') return out(413, { error: 'too_large' });
    if (!b || !Number.isInteger(b.expectedRevision) || (b.expectedRevision as number) < 0) return out(400, { error: 'invalid_input' });
    let data: string; try { data = JSON.stringify(parseCatalogue(b.catalogue)); } catch { return out(400, { error: 'invalid_input' }); }
    const expected = b.expectedRevision as number, at = new Date(now()).toISOString();
    const res = expected === 0
      ? await db.prepare('INSERT INTO catalogue_draft (id, revision, updated_at, data_json) VALUES (1, 1, ?, ?) ON CONFLICT(id) DO NOTHING').bind(at, data).run()
      : await db.prepare('UPDATE catalogue_draft SET revision = revision + 1, updated_at = ?, data_json = ? WHERE id = 1 AND revision = ?').bind(at, data, expected).run();
    return changed(res) ? out(200, { revision: expected + 1 }) : out(409, { error: 'catalogue_changed' });
  }
  const publish = p === '/admin/api/catalogue/publish', rollback = p === '/admin/api/catalogue/rollback';
  if ((publish || rollback) && m === 'POST') {
    const b = await read(request); if (b === 'too_large') return out(413, { error: 'too_large' }); if (!b) return out(400, { error: 'invalid_input' });
    const at = new Date(now()).toISOString();
    let inserted: { version: number } | null;
    if (publish) { // only the exact draft revision the owner previewed
      if (!positive(b.expectedRevision)) return out(400, { error: 'invalid_input' });
      const d = await db.prepare('SELECT data_json AS d FROM catalogue_draft WHERE id = 1 AND revision = ?').bind(b.expectedRevision).first<{ d: string }>();
      if (!d) return out(409, { error: 'catalogue_changed' });
      const prior = await latest(db);
      const replay = async (v: NonNullable<Awaited<ReturnType<typeof latest>>>) => out(200, { version: v.version, replay: true, rebuild: (await rebuildState(db, v.version))?.status ?? 'not_configured' });
      if (prior && prior.source === 'publish' && prior.draftRevision === b.expectedRevision) return replay(prior);
      try { parseCatalogue(JSON.parse(d.d)); } catch { return out(422, { error: 'draft_invalid' }); }
      // The duplicate guard lives in the INSERT, not just the pre-read. Two simultaneous requests can both see the old head.
      inserted = await db.prepare(`INSERT INTO catalogue_published (version, published_at, actor, source, from_version, data_json, draft_revision)
        SELECT COALESCE((SELECT max(version) FROM catalogue_published), 0) + 1, ?1, ?2, 'publish', NULL, data_json, ?3 FROM catalogue_draft
        WHERE id = 1 AND revision = ?3 AND NOT EXISTS (
          SELECT 1 FROM catalogue_published WHERE version = (SELECT max(version) FROM catalogue_published)
          AND source = 'publish' AND draft_revision = ?3)
        RETURNING version`).bind(at, actor, b.expectedRevision).first<{ version: number }>().catch(() => null);
      if (!inserted) {
        const current = await latest(db);
        if (current && current.source === 'publish' && current.draftRevision === b.expectedRevision) return replay(current);
        return out(409, { error: 'catalogue_changed' });
      }
    } else {
      if (!positive(b.version) || !positive(b.expectedCurrent)) return out(400, { error: 'invalid_input' });
      // Old snapshots may be compatible or malformed. Never promote malformed content to the public head.
      const source = await db.prepare('SELECT data_json AS d FROM catalogue_published WHERE version = ?').bind(b.version).first<{ d: string }>();
      if (!source) return out(409, { error: 'catalogue_changed' });
      try { parseCatalogue(JSON.parse(source.d)); } catch { return out(422, { error: 'snapshot_invalid' }); }
      inserted = await db.prepare(`INSERT INTO catalogue_published (version, published_at, actor, source, from_version, data_json)
        SELECT ?4 + 1, ?1, ?2, 'rollback', version, data_json FROM catalogue_published WHERE version = ?3
          AND (SELECT max(version) FROM catalogue_published) = ?4 AND version <> ?4
        RETURNING version`).bind(at, actor, b.version, b.expectedCurrent).first<{ version: number }>().catch(() => null);
      if (!inserted) return out(409, { error: 'catalogue_changed' });
    }
    // Return and record the exact version created by this write, even if another request publishes before our response.
    return out(200, { version: inserted.version, rebuild: await requestRebuild(db, inserted.version, at, rebuild) });
  }
  if (p === '/admin/api/catalogue/rebuild' && m === 'POST') { // retry for the version that is live now (older versions need no rebuild)
    const current = await latest(db); if (!current) return out(409, { error: 'nothing_published' });
    return out(200, { version: current.version, rebuild: await requestRebuild(db, current.version, new Date(now()).toISOString(), rebuild) });
  }
  if (p === '/admin/api/catalogue/history' && m === 'GET') {
    const { results } = await db.prepare('SELECT version, published_at AS publishedAt, actor, source, from_version AS fromVersion FROM catalogue_published ORDER BY version DESC LIMIT 50').all();
    return out(200, { versions: results });
  }
  return null;
}

/** GET /api/catalogue: the latest published snapshot only. Public by design; the draft is never reachable from here. */
export async function handlePublicCatalogue(request: Request, db: AdminDb): Promise<Response> {
  if (request.method !== 'GET') return new Response(null, { status: 405, headers: { Allow: 'GET' } });
  const row = await db.prepare('SELECT version, published_at AS publishedAt, data_json AS d FROM catalogue_published ORDER BY version DESC LIMIT 1').first<{ version: number; publishedAt: string; d: string }>();
  if (!row) return Response.json({ error: 'not_published' }, { status: 404, headers: { 'Cache-Control': 'no-store' } });
  // Historical snapshots remain immutable, but only the current public schema may leave this boundary.
  let catalogue;
  try { catalogue = parseCatalogue(JSON.parse(row.d)); }
  catch { return out(503, { error: 'catalogue_unavailable' }); }
  return Response.json({ version: row.version, publishedAt: row.publishedAt, catalogue }, { headers: { 'Cache-Control': 'public, max-age=60', 'X-Content-Type-Options': 'nosniff' } });
}
