// F02: approved gallery photographs are backed up from the GALLERY binding by name, with their own inventory and state,
// and an incomplete gallery stage keeps the whole run from reporting success. Synthetic fixtures only; no provider traffic.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { encryptBackup, decryptBackup } from '../scripts/backup-lib.ts';
import { backupKey, bucketFor, emptyR2State, galleryMatches, parseGalleryRows, planR2, readR2Inventory } from '../scripts/backup-r2-run-lib.ts';

const PASS = 'synthetic-passphrase-for-tests-only';
const sha = (b: Uint8Array) => createHash('sha256').update(b).digest('hex');

test('bindings are found by name, whatever their order; absent, duplicate or invalid bindings resolve to nothing', () => {
  const up = { binding: 'UPLOADS', bucket_name: 'cake-uploads' }, gal = { binding: 'GALLERY', bucket_name: 'cake-gallery' };
  for (const order of [[up, gal], [gal, up]]) {
    assert.equal(bucketFor({ r2_buckets: order }, 'UPLOADS'), 'cake-uploads');
    assert.equal(bucketFor({ r2_buckets: order }, 'GALLERY'), 'cake-gallery');
  }
  assert.equal(bucketFor({ r2_buckets: [up] }, 'GALLERY'), undefined);
  assert.equal(bucketFor({}, 'UPLOADS'), undefined);
  assert.equal(bucketFor({ r2_buckets: [up, { ...up, bucket_name: 'other-bucket' }] }, 'UPLOADS'), undefined);
  assert.equal(bucketFor({ r2_buckets: [{ binding: 'UPLOADS', bucket_name: 'Bad Name' }] }, 'UPLOADS'), undefined);
});

test('gallery inventory: valid rows parse; a malformed row fails the whole inventory instead of being skipped', () => {
  const ok = { k: 'gallery/g-0a1b2c3d', v: '2026-12-01T10:00:00.000Z', w: 1200, h: 1600 };
  const out = (rows: unknown[]) => ' banner\n' + JSON.stringify([{ success: true, results: rows }]);
  assert.deepEqual(parseGalleryRows(out([ok])), [{ k: ok.k, b: Date.parse(ok.v), w: 1200, h: 1600 }]);
  for (const bad of [{ ...ok, k: 'uploads/x.jpg' }, { ...ok, k: "gallery/g-0a1b2c3d' OR 1" }, { ...ok, v: 'not a date' }, { ...ok, w: 0 }, { ...ok, h: 1.5 }])
    assert.throws(() => parseGalleryRows(out([ok, bad])), /Invalid gallery/);
  assert.throws(() => parseGalleryRows('[{"success":false}]'), /shape/);
  // keyset pagination over gallery pages, and a stalled cursor is an error, never a short inventory
  const rows = Array.from({ length: 5 }, (_, i) => ({ ...ok, k: `gallery/g-0000000${i}` }));
  const page = (after: string, limit: number) => out(rows.filter((r) => r.k > after).slice(0, limit));
  assert.equal(readR2Inventory(page, 2, 10, parseGalleryRows).length, 5);
  assert.throws(() => readR2Inventory(() => out([ok, ok]), 2, 10, parseGalleryRows), /did not advance/);
});

test('a replaced gallery photograph (new updated_at) is backed up again; an unchanged one is not; keys stay in a gallery namespace', () => {
  const now = Date.parse('2026-12-15T00:00:00Z'), v1 = Date.parse('2026-12-01T00:00:00Z'), v2 = Date.parse('2026-12-10T00:00:00Z');
  const state = emptyR2State(); state.done['gallery/g-00000001'] = { bytes: v1, at: now - 86_400_000 }; state.done['gallery/g-00000002'] = { bytes: v1, at: now - 86_400_000 };
  const rows = [{ k: 'gallery/g-00000001', b: v1, w: 1, h: 1 }, { k: 'gallery/g-00000002', b: v2, w: 1, h: 1 }];
  assert.deepEqual(planR2(rows, state, now).map((r) => r.k), ['gallery/g-00000002']);
  assert.equal(backupKey('staging', 'gallery/g-00000002'), 'backups/r2/staging/gallery/g-00000002.ckbak');
});

test('synthetic restore: an encrypted gallery backup decrypts to identical bytes with the recorded dimensions; tampering fails', async () => {
  const photo = await sharp({ create: { width: 30, height: 40, channels: 3, background: '#a0522d' } }).jpeg().toBuffer();
  const row = { k: 'gallery/g-00000003', b: 1, w: 30, h: 40 };
  const blob = encryptBackup(photo, PASS);
  const restored = decryptBackup(blob, PASS);
  assert.equal(sha(restored), sha(photo));
  assert.equal(galleryMatches(row, await sharp(restored, { failOn: 'error' }).metadata()), true);
  assert.equal(galleryMatches({ ...row, w: 31 }, await sharp(restored).metadata()), false);
  const flipped = Buffer.from(blob); flipped[flipped.length - 5]! ^= 1;
  assert.throws(() => decryptBackup(flipped, PASS));
});

// Runs the real backup-r2.ts against a fake Wrangler that serves a synthetic D1 (dry run: nothing is downloaded or uploaded).
function dryRun(buckets: unknown[], d1: string, bucketArg = 'gallery') {
  const dir = mkdtempSync(join(tmpdir(), 'cake-gallery-backup-'));
  try {
    mkdirSync(join(dir, 'node_modules/wrangler/bin'), { recursive: true });
    writeFileSync(join(dir, 'wrangler.staging.jsonc'), JSON.stringify({ r2_buckets: buckets }));
    writeFileSync(join(dir, 'node_modules/wrangler/bin/wrangler.js'), `const sql = process.argv[process.argv.indexOf('--command') + 1];\n${d1}`);
    const script = fileURLToPath(new URL('../scripts/backup-r2.ts', import.meta.url));
    return spawnSync(process.execPath, [script, '--source', 'staging', '--bucket', bucketArg, '--dry-run'], { cwd: dir, env: { ...process.env, LOCALAPPDATA: dir }, encoding: 'utf8', timeout: 15000 });
  } finally { rmSync(dir, { recursive: true, force: true }); }
}
const reply = (rows: string) => `console.log(JSON.stringify([{success:true,results:${rows}}]));`;
const galleryD1 = `if (!sql.includes('FROM gallery_items WHERE status')) process.exit(9);
const rows = Array.from({length:3},(_,i)=>({k:'gallery/g-0000000'+i,v:'2026-12-0'+(i+1)+'T00:00:00Z',w:800,h:1000}));
const cursor = /> '([^']*)'/.exec(sql)?.[1] ?? '';
${reply("rows.filter(r=>r.k>cursor)")}`;

test('gallery dry run uses the GALLERY binding even when it is listed first, and plans every published photograph', () => {
  const r = dryRun([{ binding: 'GALLERY', bucket_name: 'synthetic-gallery' }, { binding: 'UPLOADS', bucket_name: 'synthetic-uploads' }], galleryD1);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /3 published gallery photographs in staging; 3 due for backup, 3 scheduled, 0 pending/);
});

test('no GALLERY binding: fine only while nothing is published; published photographs without a binding fail; a D1 error fails', () => {
  const uploadsOnly = [{ binding: 'UPLOADS', bucket_name: 'synthetic-uploads' }];
  const counts = (table: number, published: number) => `${reply(`[{n: sql.includes('sqlite_master') ? ${table} : ${published}}]`)}`;
  const noTable = dryRun(uploadsOnly, counts(0, 99));
  assert.equal(noTable.status, 0, noTable.stdout + noTable.stderr); assert.match(noTable.stdout, /nothing to back up/);
  assert.equal(dryRun(uploadsOnly, counts(1, 0)).status, 0);
  const missing = dryRun(uploadsOnly, counts(1, 2));
  assert.equal(missing.status, 2); assert.match(missing.stderr, /2 published gallery photographs .* no GALLERY binding/);
  assert.equal(dryRun(uploadsOnly, 'process.exit(1);').status, 2);
  assert.equal(dryRun(uploadsOnly, galleryD1, 'everything').status, 2, 'unknown --bucket is refused');
});

// Runs the real backup-run.ts with stub stage scripts in a synthetic working folder.
function fullRun(galleryExit: number) {
  const dir = mkdtempSync(join(tmpdir(), 'cake-backup-run-'));
  try {
    mkdirSync(join(dir, 'scripts'));
    writeFileSync(join(dir, 'scripts/backup.ts'), `import { writeFileSync } from 'node:fs'; if (process.argv[2] === 'export') writeFileSync(process.argv[3], 'synthetic');`);
    writeFileSync(join(dir, 'scripts/backup-ledger.ts'), '');
    writeFileSync(join(dir, 'scripts/backup-r2.ts'), `process.exit(process.argv.includes('gallery') ? ${galleryExit} : 0);`);
    const script = fileURLToPath(new URL('../scripts/backup-run.ts', import.meta.url));
    // PATH without PowerShell: the failure balloon is skipped instead of blocking the test.
    const r = spawnSync(process.execPath, [script, '--source', 'staging', '--force'], { cwd: dir, env: { ...process.env, LOCALAPPDATA: dir, PATH: '' }, encoding: 'utf8', timeout: 60000 });
    const statusFile = join(dir, 'cakeopedia-backup-staging', 'status.json');
    return { r, status: existsSync(statusFile) ? JSON.parse(readFileSync(statusFile, 'utf8')) : null, log: readFileSync(join(dir, 'cakeopedia-backup-staging', 'backup.log'), 'utf8') };
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

test('an incomplete gallery stage fails the run and never records success; a complete run does', () => {
  const failed = fullRun(1);
  assert.equal(failed.r.status, 1, failed.r.stdout + failed.r.stderr);
  assert.equal(failed.status.lastSuccessAt ?? null, null);
  assert.match(failed.log, /"evt":"gallery","ok":false/);
  const ok = fullRun(0);
  assert.equal(ok.r.status, 0, ok.r.stdout + ok.r.stderr);
  assert.ok(ok.status.lastSuccessAt > 0);
  assert.match(ok.log, /"evt":"gallery","ok":true/);
});
