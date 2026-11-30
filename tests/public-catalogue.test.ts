import assert from 'node:assert/strict';
import { test } from 'node:test';
import { defaultCatalogue } from '../src/data/catalogue.ts';
import { handlePublicCatalogue } from '../worker/catalogue.ts';
import type { AdminDb, Stmt } from '../worker/admin-common.ts';

const req = new Request('https://example.invalid/api/catalogue');
function published(data: unknown): AdminDb {
  return {
    prepare(sql: string): Stmt {
      assert.match(sql, /FROM catalogue_published ORDER BY version DESC LIMIT 1/);
      return {
        bind() { throw Error('unexpected bind'); },
        async first<T>() { return { version: 2, publishedAt: '2026-11-29T12:00:00Z', d: JSON.stringify(data) } as T; },
        async all() { throw Error('unexpected list'); },
        async run() { throw Error('unexpected write'); },
      };
    },
    async batch() { throw Error('unexpected write'); },
  };
}
test('public catalogue normalizes legacy snapshots without exposing retired Rasmalai prices', async () => {
  const legacy = { ...defaultCatalogue, rasmalaiCents: { '6': 1500, '7': 2000, '8': 3000, '9': 3500, '10': 3500 } };
  const response = await handlePublicCatalogue(req, published(legacy));
  assert.equal(response.status, 200);
  const result = await response.json();
  assert.equal(result.version, 2);
  assert.deepEqual(result.catalogue, defaultCatalogue);
  assert.equal(Object.hasOwn(result.catalogue, 'rasmalaiCents'), false);
  assert.ok(Object.hasOwn(legacy, 'rasmalaiCents'));
});
test('public catalogue fails closed on invalid published snapshot without leaking unknown fields', async () => {
  const response = await handlePublicCatalogue(req, published({ ...defaultCatalogue, privateNote: 'synthetic private marker' }));
  assert.equal(response.status, 503);
  assert.equal(response.headers.get('Cache-Control'), 'no-store');
  assert.deepEqual(await response.json(), { error: 'catalogue_unavailable' });
});
