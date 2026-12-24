// --bucket gallery (F02) backs up the owner's PUBLISHED gallery photographs from the GALLERY binding the same way, with its own inventory and state file.
// Incremental encrypted backup of private R2 customer pictures (new ones, and a refresh every 28 days while still attached so the lifecycle rule cannot expire the only copy) to Backblaze (the database backup alone does NOT contain them).
//   node scripts/backup-r2.ts --source production|staging [--bucket uploads|gallery] [--dry-run]
// Reads the list of attached pictures from D1 (read-only query), downloads each NEW picture through Wrangler, checks its size against the database, encrypts it
// with the DPAPI-stored passphrase and uploads it with the write-only B2 key. Temp files live in the user's state folder (not OneDrive, not Git) and are removed.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { credsPath, loadCreds } from './b2-lib.ts';
import { encryptBackup } from './backup-lib.ts';
import sharp from 'sharp';
import { backupKey, bucketFor, emptyR2State, galleryInventorySql, galleryMatches, isSafeKey, parseGalleryRows, parseJsonc, readR2Inventory, planR2, sizeMatches, type GalleryRow, type R2State, type UploadRow } from './backup-r2-run-lib.ts';
import { readPassphrase } from './backup-secret.ts';
import { configPath } from './backup-run-lib.ts';
import { putObject } from './backup-upload-lib.ts';

const args = process.argv.slice(2), source = args[args.indexOf('--source') + 1] ?? '', dry = args.includes('--dry-run');
const kind = args.includes('--bucket') ? args[args.indexOf('--bucket') + 1] ?? '' : 'uploads', gallery = kind === 'gallery';
const CONFIG: Record<string, string> = { production: 'wrangler.production.jsonc', staging: 'wrangler.staging.jsonc' };
const config = CONFIG[source] && configPath(CONFIG[source]!);
if (!config || !['uploads', 'gallery'].includes(kind)) { console.error('Usage: node scripts/backup-r2.ts --source production|staging [--bucket uploads|gallery] [--dry-run]'); process.exit(2); }
const stateDir = join(process.env.LOCALAPPDATA ?? '.', source === 'production' ? 'cakeopedia-backup' : `cakeopedia-backup-${source}`), stateFile = join(stateDir, gallery ? 'gallery-done.json' : 'r2-done.json');
mkdirSync(stateDir, { recursive: true });
const wrangler = (argv: string[]) => execFileSync(process.execPath, ['node_modules/wrangler/bin/wrangler.js', ...argv, '--config', config], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 5 * 60_000, maxBuffer: 20_000_000 });

const d1 = (sql: string) => wrangler(['d1', 'execute', 'DB', '--remote', '--json', '--command', sql]);
const bucket = bucketFor(parseJsonc(readFileSync(config, 'utf8')), gallery ? 'GALLERY' : 'UPLOADS') ?? '';
if (!bucket && gallery) {
  // No GALLERY binding is only acceptable while the database holds no published gallery photograph; otherwise coverage is incomplete.
  let n = -1;
  try { const t = parseCount(d1(`SELECT COUNT(*) AS n FROM sqlite_master WHERE type = 'table' AND name = 'gallery_items'`)); n = t === 0 ? 0 : parseCount(d1(`SELECT COUNT(*) AS n FROM gallery_items WHERE status = 'published'`)); } catch { /* n stays -1 */ }
  if (n === 0) { console.log(`No GALLERY binding in ${config} and no published gallery photographs in ${source}: nothing to back up.`); process.exit(0); }
  console.error(n > 0 ? `${n} published gallery photographs in ${source} but no GALLERY binding in ${config}: backup incomplete.` : `Could not read the gallery inventory from the ${source} database.`);
  process.exit(2);
}
if (!bucket) { console.error(`Could not identify exactly one ${gallery ? 'GALLERY' : 'UPLOADS'} R2 binding in the Wrangler config.`); process.exit(2); }
function parseCount(out: string) { const n = (JSON.parse(out.slice(out.indexOf('['))) as { results: { n: unknown }[] }[])[0]!.results[0]!.n; if (!Number.isSafeInteger(n)) throw new Error('count'); return n as number; }
let state: R2State = emptyR2State();
try {
  const saved = JSON.parse(readFileSync(stateFile, 'utf8')) as R2State;
  if (saved?.done && typeof saved.done === 'object' && !Array.isArray(saved.done)) state = { done: Object.assign(Object.create(null), saved.done) };
} catch { /* first run or damaged state: back up everything due */ }

let rows: UploadRow[];
const what = gallery ? 'published gallery photographs' : 'attached pictures';
try {
  rows = gallery
    ? readR2Inventory<GalleryRow>((after, limit) => d1(galleryInventorySql(after, limit)), 1000, 100, parseGalleryRows)
    : readR2Inventory((after, limit) => d1(`SELECT object_key AS k, bytes AS b FROM uploads WHERE enquiry_id IS NOT NULL AND deleted_at IS NULL AND ready_at IS NOT NULL AND object_key > '${after}' ORDER BY object_key LIMIT ${limit}`));
}
catch { console.error(`Could not read the ${what} list from the ${source} database. Is the schema applied (migrations) and Wrangler logged in?`); process.exit(2); }
const due = planR2(rows, state, Date.now(), Number.POSITIVE_INFINITY), todo = due.slice(0, 40), pending = due.length - todo.length;
console.log(`${rows.length} ${what} in ${source}; ${due.length} due for backup, ${todo.length} scheduled, ${pending} pending${dry ? ' (dry run: nothing downloaded or uploaded)' : ''}.`);
if (dry || todo.length === 0) process.exit(0);

const passphrase = readPassphrase() ?? (console.error('No backup passphrase: run node scripts/backup-passphrase.ts set'), process.exit(1));
const writer = loadCreds(credsPath('writer'));
let ok = 0, failed = 0;
for (const row of todo) {
  const tmp = join(stateDir, `r2tmp-${process.pid}-${ok + failed}.bin`);
  try {
    if (!isSafeKey(row.k)) throw new Error('unsafe key');
    execFileSync(process.execPath, ['node_modules/wrangler/bin/wrangler.js', 'r2', 'object', 'get', `${bucket}/${row.k}`, '--file', tmp, '--remote', '--config', config], { stdio: 'ignore', timeout: 5 * 60_000 });
    const size = statSync(tmp).size;
    if (gallery ? !(size > 0 && galleryMatches(row as GalleryRow, await sharp(tmp, { failOn: 'error' }).metadata())) : !sizeMatches(row, size)) throw new Error('integrity mismatch');
    await putObject(writer, backupKey(source, row.k), new Uint8Array(encryptBackup(readFileSync(tmp), passphrase)), Date.now());
    Object.defineProperty(state.done, row.k, { value: { bytes: row.b, at: Date.now() }, enumerable: true, configurable: true, writable: true }); // the fingerprint: byte size for uploads, updated_at for gallery
    const nextState = stateFile + '.' + process.pid + '.tmp';
    writeFileSync(nextState, JSON.stringify(state)); renameSync(nextState, stateFile); // atomic checkpoint after each picture
    ok++;
  } catch { failed++; console.error(`Picture ${ok + failed} backup failed; inspect the local stage without exposing private content.`); }
  finally { if (existsSync(tmp)) rmSync(tmp, { force: true }); }
}
console.log(`R2 ${kind} backup: ${ok} uploaded, ${failed} failed, ${pending} pending from this inventory.`);
// A capped batch with work left is incomplete. The parent records failure and retries rather than skipping for 20 hours.
process.exit(failed || pending ? 1 : 0);
