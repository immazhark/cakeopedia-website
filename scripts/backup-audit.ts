// Retention-consistency audit: every picture referenced by a RETAINED database backup must be recoverable (or be one that was erased since).
//   node scripts/backup-audit.ts --source staging|production        (needs the reader key: b2-reader-import.ts, and the DPAPI passphrase)
// Version-aware: it lists ALL versions (including hidden ones, which stay recoverable by version id until the lifecycle rule deletes them). For each retained
// snapshot under backups/d1/<source>/ it restores into a scratch in-memory database, lists the attached pictures and checks that a picture backup exists
// under backups/r2/<source>/. A missing picture is a FAILURE unless a matching tombstone or erasure ledger record exists; a recorded erasure is expected to lose its
// backup to the lifecycle rule and is reported as info. Prints counts and short ids only, never keys or content.
import { execFileSync } from 'node:child_process';
import { DatabaseSync } from 'node:sqlite';
import { credsPath, loadCreds, s3 } from './b2-lib.ts';
import { decryptBackup } from './backup-lib.ts';
import { listRetainedVersions, readLivePictureInventory, auditPictureCoverage, type PictureIdentity } from './backup-audit-lib.ts';
import { readLedgerInventory } from './erasure-ledger-lib.ts';
import { readPassphrase } from './backup-secret.ts';

const source = process.argv[process.argv.indexOf('--source') + 1] ?? '';
const CONFIG: Record<string, string> = { production: 'wrangler.production.jsonc', staging: 'wrangler.staging.jsonc' };
if (!CONFIG[source]) { console.error('Usage: node scripts/backup-audit.ts --source staging|production'); process.exit(2); }
const reader = loadCreds(credsPath('reader')), passphrase = readPassphrase() ?? (console.error('No backup passphrase stored.'), process.exit(1));
const text = (b: Uint8Array) => Buffer.from(b).toString('utf8');

const listVersions = (prefix: string) => listRetainedVersions(prefix, async (keyMarker,versionMarker) => {
  const r = await s3(reader, 'GET', '', { query: `versions&prefix=${encodeURIComponent(prefix)}${keyMarker ? '&key-marker=' + encodeURIComponent(keyMarker) + '&version-id-marker=' + encodeURIComponent(versionMarker) : ''}` });
  if (r.status !== 200) throw new Error(`version listing failed (HTTP ${r.status})`);
  return text(r.body);
});

const query = (sql:string) => execFileSync(process.execPath, ['node_modules/wrangler/bin/wrangler.js','d1','execute','DB','--remote','--json','--config',CONFIG[source]!,'--command',sql],{encoding:'utf8',stdio:['ignore','pipe','ignore'],maxBuffer:20_000_000,timeout:5*60_000});
const live = readLivePictureInventory((after,limit)=>query(`SELECT u.object_key AS k, u.deleted_at AS d, e.public_reference AS r FROM uploads u LEFT JOIN enquiries e ON e.id=u.enquiry_id WHERE u.enquiry_id IS NOT NULL AND u.ready_at IS NOT NULL AND u.object_key > '${after}' ORDER BY u.object_key LIMIT ${limit}`));
const erased = new Set(readLedgerInventory((after,limit)=>query(`SELECT reference AS r, erased_at AS t, source AS s FROM erasure_ledger WHERE reference > '${after}' ORDER BY reference LIMIT ${limit}`)).keys());
let bad = 0;
const check = (ok: boolean, msg: string) => { console.log(`${ok ? 'PASS' : 'FAIL'} ${msg}`); if (!ok) bad++; };

const snapshots = await listVersions(`backups/d1/${source}/`);
const pictureVersions = await listVersions(`backups/r2/${source}/`);
const pictures = new Set(pictureVersions.filter(v=>v.key.endsWith('.ckbak')).map(v=>v.key.slice(`backups/r2/${source}/`.length).replace(/\.ckbak$/, '')));
const hiddenSnaps = snapshots.filter(v => v.hidden).length;
console.log(`${snapshots.length} retained database version(s) (${hiddenSnaps} hidden); ${pictures.size} picture key(s) with retained versions.`);
check(snapshots.length > 0, 'at least one retained database version exists');
const current = auditPictureCoverage([...live.values()].filter(r=>r.d===null),live,erased,pictures);
check(current.missing.length===0&&current.conflicts.length===0, `current picture inventory: ${current.listed.length} listed, ${current.missing.length} missing, ${current.conflicts.length} conflicting identity/erasure records`);
for (const ver of snapshots) {
  const snap = ver.key;
  const got = await s3(reader, 'GET', snap, { query: `versionId=${encodeURIComponent(ver.versionId)}` });
  if (got.status !== 200) { check(false, `snapshot ${snap.slice(-16)} could not be downloaded (${got.status})`); continue; }
  const db = new DatabaseSync(':memory:');
  try { db.exec(decryptBackup(Buffer.from(got.body), passphrase).toString('utf8'));
  const attached = db.prepare('SELECT u.object_key AS k, e.public_reference AS r FROM uploads u LEFT JOIN enquiries e ON e.id=u.enquiry_id WHERE u.enquiry_id IS NOT NULL AND u.ready_at IS NOT NULL AND u.deleted_at IS NULL').all() as unknown as PictureIdentity[];
  const coverage = auditPictureCoverage(attached,live,erased,pictures);
  check(coverage.missing.length===0&&coverage.conflicts.length===0,`snapshot ${snap.slice(-16)}${ver.hidden?' (hidden)':''}: ${attached.length} attached picture(s): ${coverage.listed.length} listed, ${coverage.erased.length} recorded erasures/tombstones, ${coverage.missing.length} missing without evidence of erasure, ${coverage.conflicts.length} conflicts`);
  } catch { check(false, 'retained database version could not be decrypted or read'); } finally { db.close(); }
}
console.log(bad ? `\n${bad} inconsistency(ies) found` : '\nRetention listing consistent: current and historical picture coverage is accounted for by a listed version or recorded erasure; picture ciphertext recovery is not proven by this audit');
process.exitCode = bad ? 1 : 0;
