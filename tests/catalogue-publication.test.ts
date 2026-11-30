import assert from 'node:assert/strict';
import { before, after, beforeEach, test } from 'node:test';
import { readFile } from 'node:fs/promises';
import { Miniflare } from 'miniflare';
import { defaultCatalogue } from '../src/data/catalogue.ts';
import { routeCatalogue, handlePublicCatalogue } from '../worker/catalogue.ts';
import type { AdminDb, Stmt } from '../worker/admin-common.ts';

let mf: Miniflare;
let db: Awaited<ReturnType<Miniflare['getD1Database']>>;
const origin = 'https://synthetic.example.invalid';
const actor = 'owner@example.invalid';
const now = () => Date.UTC(2026, 10, 30, 12);
before(async () => {
  mf = new Miniflare({ modules: true, script: 'export default { fetch() { return new Response("test"); } }', compatibilityDate: '2026-07-30', d1Databases: ['DB'] });
  db = await mf.getD1Database('DB');
  for (const file of ['0016_catalogue.sql', '0020_catalogue_rebuilds.sql']) {
    const sql = (await readFile(new URL('../migrations/' + file, import.meta.url), 'utf8')).replace(/^--.*$/gm, '');
    await db.batch(sql.split(';').map(s => s.trim()).filter(Boolean).map(s => db.prepare(s)));
  }
});
after(async () => { await mf?.dispose(); });
beforeEach(async () => {
  await db.batch(['DELETE FROM catalogue_rebuilds', 'DELETE FROM catalogue_published', 'DELETE FROM catalogue_draft'].map(s => db.prepare(s)));
});
const call = async (path: string, body: object, method = 'POST', database: AdminDb = db, rebuild?: () => Promise<boolean>) => {
  const url = new URL('/admin/api/catalogue' + path, origin);
  return (await routeCatalogue(new Request(url, { method, body: JSON.stringify(body), headers: { 'Content-Type': 'application/json' } }), database, actor, now, url, rebuild))!;
};
const count = async () => (await db.prepare('SELECT count(*) AS n FROM catalogue_published').first<{ n: number }>())!.n;

test('two concurrent publications of the same draft converge on one version and one rebuild request', { timeout: 15000 }, async () => {
  assert.equal((await call('', { expectedRevision: 0, catalogue: defaultCatalogue }, 'PUT')).status, 200);
  const underlying: AdminDb = db;
  let reads = 0, release!: () => void;
  const barrier = new Promise<void>(resolve => { release = resolve; });
  // Force both requests to observe the same prior state before either insertion.
  const concurrent: AdminDb = {
    prepare(sql) {
      const stmt = underlying.prepare(sql);
      if (!sql.startsWith('SELECT version, published_at AS publishedAt, source,')) return stmt;
      return {
        bind: stmt.bind.bind(stmt), all: stmt.all.bind(stmt), run: stmt.run.bind(stmt),
        async first<T>() {
          const result = await stmt.first<T>();
          if (++reads <= 2) { if (reads === 2) release(); await barrier; }
          return result;
        },
      } satisfies Stmt;
    },
    batch: underlying.batch.bind(underlying),
  };
  let rebuilds = 0;
  const publish = () => call('/publish', { expectedRevision: 1 }, 'POST', concurrent, async () => { rebuilds++; return true; });
  const responses = await Promise.all([publish(), publish()]);
  assert.deepEqual(responses.map(r => r.status), [200, 200]);
  const receipts = await Promise.all(responses.map(r => r.json() as Promise<{ version: number; replay?: boolean }>));
  assert.deepEqual(receipts.map(r => r.version), [1, 1]);
  assert.equal(receipts.filter(r => r.replay).length, 1);
  assert.equal(await count(), 1);
  assert.equal(rebuilds, 1);
});

test('rollback refuses a malformed historical snapshot and leaves the current valid version untouched', async () => {
  const insert = (version: number, data: object) => db.prepare("INSERT INTO catalogue_published (version,published_at,actor,source,data_json) VALUES (?,?,?,'publish',?)").bind(version, new Date(now()).toISOString(), actor, JSON.stringify(data)).run();
  await insert(1, { ...defaultCatalogue, privateNote: 'synthetic unexpected field' });
  await insert(2, defaultCatalogue);
  let rebuilds = 0;
  const response = await call('/rollback', { version: 1, expectedCurrent: 2 }, 'POST', db, async () => { rebuilds++; return true; });
  assert.equal(response.status, 422);
  assert.deepEqual(await response.json(), { error: 'snapshot_invalid' });
  assert.equal(await count(), 2);
  assert.equal(rebuilds, 0);
  const current = await handlePublicCatalogue(new Request(origin + '/api/catalogue'), db);
  assert.equal(current.status, 200);
  assert.equal((await current.json() as { version: number }).version, 2);
});

test('a valid legacy snapshot remains recoverable without exposing retired prices', async () => {
  const legacy = { ...defaultCatalogue, rasmalaiCents: { '6': 1500 } };
  for (const [version, data] of [[1, legacy], [2, defaultCatalogue]] as const) {
    await db.prepare("INSERT INTO catalogue_published (version,published_at,actor,source,data_json) VALUES (?,?,?,'publish',?)").bind(version, new Date(now()).toISOString(), actor, JSON.stringify(data)).run();
  }
  const response = await call('/rollback', { version: 1, expectedCurrent: 2 });
  assert.equal(response.status, 200);
  assert.equal((await response.json() as { version: number }).version, 3);
  const current = await handlePublicCatalogue(new Request(origin + '/api/catalogue'), db);
  assert.deepEqual((await current.json() as { catalogue: unknown }).catalogue, defaultCatalogue);
  assert.equal((await db.prepare('SELECT data_json AS d FROM catalogue_published WHERE version=1').first<{d:string}>())!.d, JSON.stringify(legacy));
});
