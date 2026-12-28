// Staging backup + restoration drill with SYNTHETIC data only (never production, never real customer data).
//   node scripts/backup-drill.ts setup     create one synthetic enquiry + attached picture and one published synthetic gallery photo in STAGING; record SHA-256s
//   (then: node scripts/backup-run.ts --source staging --force)
//   node scripts/backup-drill.ts erase     record the live table counts the backup should hold, then erase the synthetic enquiry live (same SQL as the owner
//                                          Erase action) and upload the newer ledger, so the backup predates the erasure as in a real restore
//   node scripts/backup-drill.ts verify    restore from Backblaze (needs the reader key: b2-reader-import.ts) and prove database, picture, gallery and ledger replay
//   node scripts/backup-drill.ts cleanup   delete the synthetic staging records and local files again
// Run from the build mirror folder (it needs node_modules). Nothing here prints a key, passphrase or file content.
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { join } from 'node:path';
import sharp from 'sharp';
import { credsPath, loadCreds, s3 } from './b2-lib.ts';
import { decryptBackup, checkRestore, REQUIRED_TABLES } from './backup-lib.ts';
import { backupKey, bucketFor, parseJsonc } from './backup-r2-run-lib.ts';
import { readPassphrase } from './backup-secret.ts';
import { parseLedger } from './erasure-ledger-lib.ts';
import { reapplyErasureSql } from '../worker/erase.ts';

const command = process.argv[2], CONFIG = 'wrangler.staging.jsonc';
const stateDir = join(process.env.LOCALAPPDATA ?? '.', 'cakeopedia-backup-staging'), stateFile = join(stateDir, 'drill-state.json');
mkdirSync(stateDir, { recursive: true });
const config = parseJsonc(readFileSync(CONFIG, 'utf8'));
const bucket = bucketFor(config, 'UPLOADS') ?? (console.error('Could not identify exactly one UPLOADS R2 binding.'), process.exit(2));
const galleryBucket = bucketFor(config, 'GALLERY') ?? (console.error('Could not identify exactly one GALLERY R2 binding.'), process.exit(2));
const wrangler = (argv: string[]) => execFileSync(process.execPath, ['node_modules/wrangler/bin/wrangler.js', ...argv, '--config', CONFIG], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 5 * 60_000, maxBuffer: 20_000_000 });
const d1 = (sql: string): Record<string, unknown>[] => { const out = wrangler(['d1', 'execute', 'DB', '--remote', '--json', '--command', sql]); return (JSON.parse(out.slice(out.indexOf('['))) as { results: Record<string, unknown>[] }[])[0]!.results; };
let bad = 0;
const check = (ok: boolean, msg: string) => { console.log(`${ok ? 'PASS' : 'FAIL'} ${msg}`); if (!ok) bad++; };
const sha = (b: Uint8Array) => createHash('sha256').update(b).digest('hex');
interface Drill { ts: number; enquiryId: string; uploadId: string; ref: string; key: string; bytes: number; sha256: string; galleryId: string; gallerySha256: string; counts?: Record<string, number> }
// cron (every 5 minutes) writes or purges these between the backup and the count, so they cannot be compared exactly
const COUNTED = REQUIRED_TABLES.filter((t) => !['request_rate_windows', 'maintenance_runs', 'upload_sessions', 'uploads'].includes(t));
const load = (): Drill => JSON.parse(readFileSync(stateFile, 'utf8')) as Drill;

if (command === 'setup') {
  const ts = Date.now(), enquiryId = `drill-${ts}`, uploadId = `drill-up-${ts}`, ref = `CK-drill-${ts}`, key = `uploads/drill-${ts}.jpg`;
  const jpeg = await sharp({ create: { width: 96, height: 64, channels: 3, background: { r: 214, g: 150, b: 120 } } }).jpeg({ quality: 80 }).toBuffer();
  const galleryId = `g-${createHash('sha256').update(String(ts)).digest('hex').slice(0, 8)}`, iso = new Date(ts).toISOString();
  const photo = await sharp({ create: { width: 48, height: 32, channels: 3, background: { r: 120, g: 150, b: 214 } } }).jpeg({ quality: 80 }).toBuffer();
  const tmp = join(stateDir, `r2tmp-drill-${ts}.jpg`), gtmp = join(stateDir, `r2tmp-drill-${ts}-g.jpg`), sqlFile = join(stateDir, `r2tmp-drill-${ts}.sql`);
  try {
    writeFileSync(tmp, jpeg); writeFileSync(gtmp, photo);
    wrangler(['r2', 'object', 'put', `${bucket}/${key}`, '--file', tmp, '--content-type', 'image/jpeg', '--remote']);
    wrangler(['r2', 'object', 'put', `${galleryBucket}/gallery/${galleryId}`, '--file', gtmp, '--content-type', 'image/jpeg', '--remote']);
    writeFileSync(sqlFile, [
      `INSERT INTO enquiries (id, submission_id, payload_hash, public_reference, created_at, payload_json) VALUES ('${enquiryId}', 'drill-sub-${ts}', 'drillhash', '${ref}', ${ts}, '{"name":"Drill Synthetic","synthetic":true}');`,
      `INSERT INTO uploads (id, submission_id, object_key, content_type, bytes, created_at, enquiry_id, ready_at) VALUES ('${uploadId}', 'drill-sub-${ts}', '${key}', 'image/jpeg', ${jpeg.length}, ${ts}, '${enquiryId}', ${ts});`,
      `INSERT INTO gallery_items (id, category, alt, status, content_type, width, height, created_at, updated_at) VALUES ('${galleryId}', 'floral', 'Synthetic backup drill photo', 'published', 'image/jpeg', 48, 32, '${iso}', '${iso}');`].join('\n'));
    wrangler(['d1', 'execute', 'DB', '--remote', '--file', sqlFile]);
    writeFileSync(stateFile, JSON.stringify({ ts, enquiryId, uploadId, ref, key, bytes: jpeg.length, sha256: sha(jpeg), galleryId, gallerySha256: sha(photo) } satisfies Drill));
    check(d1(`SELECT count(*) AS n FROM gallery_items WHERE id = '${galleryId}' AND status = 'published'`)[0]?.n === 1, `synthetic published gallery photo ${galleryId} (${photo.length} bytes) created in STAGING D1 + gallery R2`);
    check(d1(`SELECT count(*) AS n FROM uploads WHERE id = '${uploadId}'`)[0]?.n === 1, `synthetic enquiry ${ref} and picture (${jpeg.length} bytes, sha256 ${sha(jpeg).slice(0, 12)}...) created in STAGING D1 + private R2`);
  } finally { rmSync(tmp, { force: true }); rmSync(gtmp, { force: true }); rmSync(sqlFile, { force: true }); }
} else if (command === 'erase') {
  const drill = load();
  // a rerun after a failed step keeps the first counts and repeats the erase, which is idempotent
  drill.counts ??= Object.fromEntries(COUNTED.map((t) => [t, Number(d1(`SELECT count(*) AS n FROM ${t}`)[0]?.n)]));
  writeFileSync(stateFile, JSON.stringify(drill));
  wrangler(['d1', 'execute', 'DB', '--remote', '--command', reapplyErasureSql(drill.ref, Date.now()).join(' ')]);
  wrangler(['r2', 'object', 'delete', `${bucket}/${drill.key}`, '--remote']); // the owner Erase deletes the picture too; without this /health/storage reports an untracked file
  check(d1(`SELECT json_extract(payload_json, '$.erased') AS e FROM enquiries WHERE id = '${drill.enquiryId}'`)[0]?.e === 1 && d1(`SELECT count(*) AS n FROM erasure_ledger WHERE reference = '${drill.ref}'`)[0]?.n === 1, 'synthetic enquiry erased live and recorded in the erasure ledger');
  execFileSync(process.execPath, ['scripts/backup-ledger.ts', '--source', 'staging'], { stdio: 'inherit', timeout: 5 * 60_000 });
  process.exitCode = bad ? 1 : 0;
} else if (command === 'verify') {
  const drill = load(), reader = loadCreds(credsPath('reader')), passphrase = readPassphrase() ?? (console.error('No backup passphrase stored.'), process.exit(1));
  // 1. the newest staging database backup (the dated names sort chronologically)
  const listing = await s3(reader, 'GET', '', { query: 'list-type=2&prefix=backups%2Fd1%2Fstaging%2F' });
  const keys = [...Buffer.from(listing.body).toString('utf8').matchAll(/<Key>([^<]+)<\/Key>/g)].map((m) => m[1]!).sort();
  check(listing.status === 200 && keys.length > 0, `reader lists staging database backups (${keys.length})`);
  const dbObject = await s3(reader, 'GET', keys.at(-1)!);
  check(dbObject.status === 200, 'database backup downloaded with the read-only key');
  const sql = decryptBackup(Buffer.from(dbObject.body), passphrase).toString('utf8');
  if (checkRestore(sql, REQUIRED_TABLES).integrity !== 'ok') throw new Error('Restored staging dump failed structural integrity.');
  const db = new DatabaseSync(':memory:'); db.exec(sql);
  check((db.prepare('PRAGMA integrity_check').get() as { integrity_check: string }).integrity_check === 'ok', 'restored database passes integrity_check in an isolated scratch database');
  const row = db.prepare('SELECT public_reference AS r FROM enquiries WHERE id = ?').get(drill.enquiryId) as { r: string } | undefined;
  const up = db.prepare('SELECT object_key AS k, bytes AS b FROM uploads WHERE id = ?').get(drill.uploadId) as { k: string; b: number } | undefined;
  check(row?.r === drill.ref && up?.k === drill.key && up?.b === drill.bytes, 'the synthetic enquiry and its picture record are present in the restored database');
  if (!drill.counts) throw new Error('Run backup-drill.ts erase after the backup first.');
  for (const table of COUNTED) { // counts recorded live right after the backup, before the erasure
    const restored = (db.prepare(`SELECT count(*) AS n FROM ${table}`).get() as { n: number }).n;
    check(drill.counts[table] === restored, `row count for ${table}: live at backup ${drill.counts[table]} = restored ${restored}`);
  }
  check((db.prepare(`SELECT json_extract(payload_json, '$.erased') AS e FROM enquiries WHERE id = ?`).get(drill.enquiryId) as { e: number | null }).e !== 1, 'the restored backup predates the erasure (synthetic enquiry not erased in it)');
  // 2. the picture backup, decrypted and compared with the SHA-256 recorded before it left staging
  const pic = await s3(reader, 'GET', backupKey('staging', drill.key));
  check(pic.status === 200, 'picture backup downloaded with the read-only key');
  const restored = decryptBackup(Buffer.from(pic.body), passphrase);
  check(restored.length === drill.bytes && sha(restored) === drill.sha256, `restored picture is byte-identical: size ${restored.length} = ${drill.bytes} and SHA-256 matches (${sha(restored).slice(0, 12)}...)`);
  check(restored.length === up?.b, 'restored picture size equals the size recorded in the restored database');
  // 3. the published gallery photograph
  const g = db.prepare('SELECT status FROM gallery_items WHERE id = ?').get(drill.galleryId) as { status: string } | undefined;
  const gpic = await s3(reader, 'GET', backupKey('staging', `gallery/${drill.galleryId}`));
  check(g?.status === 'published' && gpic.status === 200 && sha(decryptBackup(Buffer.from(gpic.body), passphrase)) === drill.gallerySha256, 'published gallery photo restored byte-identical (SHA-256 matches) with its record');
  // 4. erasure ledger replay with the operator tool, on the dump that predates the erasure
  const lobj = await s3(reader, 'GET', 'backups/ledger/staging/erasure-ledger.ckbak');
  const ledgerText = lobj.status === 200 ? decryptBackup(Buffer.from(lobj.body), passphrase).toString('utf8') : '';
  check(parseLedger(ledgerText).has(drill.ref), 'newest ledger from Backblaze lists the erasure made after the backup');
  const dumpFile = join(stateDir, 'drill-restore.sql'), ledgerFile = join(stateDir, 'drill-ledger.txt'), outFile = join(stateDir, 'drill-restore-reerased.sql');
  try {
    writeFileSync(dumpFile, sql); writeFileSync(ledgerFile, ledgerText); rmSync(outFile, { force: true });
    execFileSync(process.execPath, ['scripts/reapply-erasures.ts', '--dump', dumpFile, '--ledger', ledgerFile, '--out', outFile], { stdio: 'inherit' });
    const re = new DatabaseSync(':memory:'); re.exec(readFileSync(outFile, 'utf8'));
    const e = re.prepare(`SELECT json_extract(payload_json, '$.erased') AS e, payload_json AS p FROM enquiries WHERE id = ?`).get(drill.enquiryId) as { e: number; p: string };
    const ups = (re.prepare('SELECT count(*) AS n FROM uploads WHERE id = ?').get(drill.uploadId) as { n: number }).n;
    check(e.e === 1 && !e.p.includes('Drill Synthetic') && ups === 0 && (re.prepare('PRAGMA integrity_check').get() as { integrity_check: string }).integrity_check === 'ok', 'ledger replay: the synthetic enquiry comes out erased, its picture record dropped, integrity ok');
    re.close();
  } finally { for (const f of [dumpFile, ledgerFile, outFile]) rmSync(f, { force: true }); }
  console.log(bad ? `\n${bad} check(s) FAILED` : '\nStaging drill verified: database and attachment restored in isolation with matching integrity evidence');
  process.exitCode = bad ? 1 : 0;
} else if (command === 'cleanup') {
  const drill = load();
  wrangler(['r2', 'object', 'delete', `${bucket}/${drill.key}`, '--remote']);
  wrangler(['r2', 'object', 'delete', `${galleryBucket}/gallery/${drill.galleryId}`, '--remote']);
  // the ledger row stays: it is append-only and holds only the synthetic reference
  wrangler(['d1', 'execute', 'DB', '--remote', '--command', `DELETE FROM uploads WHERE id = '${drill.uploadId}'; DELETE FROM enquiries WHERE id = '${drill.enquiryId}'; DELETE FROM gallery_items WHERE id = '${drill.galleryId}';`]);
  check(d1(`SELECT (SELECT count(*) FROM uploads WHERE id = '${drill.uploadId}') + (SELECT count(*) FROM enquiries WHERE id = '${drill.enquiryId}') + (SELECT count(*) FROM gallery_items WHERE id = '${drill.galleryId}') AS n`)[0]?.n === 0, 'synthetic staging records deleted (D1 rows gone)');
  let gone = false; try { wrangler(['r2', 'object', 'get', `${bucket}/${drill.key}`, '--file', join(stateDir, 'r2tmp-gone.bin'), '--remote']); } catch { gone = true; }
  rmSync(join(stateDir, 'r2tmp-gone.bin'), { force: true });
  check(gone, 'synthetic picture deleted from the private staging R2 bucket');
  let ggone = false; try { wrangler(['r2', 'object', 'get', `${galleryBucket}/gallery/${drill.galleryId}`, '--file', join(stateDir, 'r2tmp-gone.bin'), '--remote']); } catch { ggone = true; }
  rmSync(join(stateDir, 'r2tmp-gone.bin'), { force: true });
  check(ggone, 'synthetic gallery photo deleted from the staging gallery bucket');
  if (existsSync(stateFile)) rmSync(stateFile);
  process.exitCode = bad ? 1 : 0;
} else { console.error('Usage: node scripts/backup-drill.ts setup | erase | verify | cleanup'); process.exitCode = 2; }
