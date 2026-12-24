import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { MIN_PASSPHRASE, REQUIRED_TABLES, checkRestore, decryptBackup, encryptBackup } from '../scripts/backup-lib.ts';

const pass = 'a-long-synthetic-passphrase-for-tests';
const plain = Buffer.from('CREATE TABLE t (x TEXT); INSERT INTO t VALUES (\'SYNTHETIC-PRIVATE-NAME\');');

test('backup: round trip works, the file never contains the plain text, and each encryption is different', () => {
  const a = encryptBackup(plain, pass), b = encryptBackup(plain, pass);
  assert.deepEqual(decryptBackup(a, pass), plain);
  assert.ok(!a.includes('SYNTHETIC-PRIVATE-NAME'));
  assert.ok(!a.equals(b)); // fresh salt and iv every time
});

test('backup: a wrong passphrase, a flipped byte, truncation and a foreign file all fail to decrypt', () => {
  const blob = encryptBackup(plain, pass);
  assert.throws(() => decryptBackup(blob, pass + 'x'), /Wrong passphrase or damaged/);
  const flipped = Buffer.from(blob); flipped[flipped.length - 3] = flipped[flipped.length - 3]! ^ 1;
  assert.throws(() => decryptBackup(flipped, pass), /Wrong passphrase or damaged/);
  assert.throws(() => decryptBackup(blob.subarray(0, blob.length - 4), pass), /Wrong passphrase or damaged/);
  assert.throws(() => decryptBackup(Buffer.from('not a backup at all, just some text'), pass), /Not a Cakeopedia backup/);
});

test('backup: a short passphrase is refused for both encryption and decryption', () => {
  const short = 'x'.repeat(MIN_PASSPHRASE - 1);
  assert.throws(() => encryptBackup(plain, short), /at least/);
  assert.throws(() => decryptBackup(encryptBackup(plain, pass), short), /at least/);
});

test('restore check: counts rows, runs the integrity check and refuses a backup missing a required table', () => {
  const sql = 'CREATE TABLE enquiries (id TEXT PRIMARY KEY); INSERT INTO enquiries VALUES (\'a\'), (\'b\'); CREATE TABLE quotes (id TEXT);';
  const r = checkRestore(sql, ['enquiries', 'quotes']);
  assert.deepEqual(r.tables, { enquiries: 2, quotes: 0 });
  assert.equal(r.integrity, 'ok');
  assert.throws(() => checkRestore(sql, ['enquiries', 'payments']), /table "payments" is missing/);
  assert.throws(() => checkRestore('CREATE TABLE broken (', ['enquiries']));
});

test('the required table list covers the money, enquiry and upload records', () => {
  for (const t of ['enquiries', 'quotes', 'payments', 'uploads']) assert.ok(REQUIRED_TABLES.includes(t), t);
});

test('the required restore schema includes the erasure ledger and catalogue recovery state', () => {
  for (const t of ['erasure_ledger', 'catalogue_draft', 'catalogue_rebuilds', 'communications', 'gallery_items', 'day_orders']) assert.ok(REQUIRED_TABLES.includes(t), t);
  const incomplete = REQUIRED_TABLES.filter(t => t !== 'erasure_ledger').map(t => 'CREATE TABLE "' + t + '" (id TEXT);').join('\n');
  assert.throws(() => checkRestore(incomplete, REQUIRED_TABLES), /erasure_ledger/);
});


test('restore rejects relational corruption even if structural SQLite integrity is ok',()=>{
  const ddl='PRAGMA foreign_keys=OFF; CREATE TABLE parent(id TEXT PRIMARY KEY); CREATE TABLE child(parent_id TEXT REFERENCES parent(id)); ';
  assert.throws(()=>checkRestore(ddl+"INSERT INTO child VALUES ('missing');",['parent','child']),/foreign.key/i);
  assert.equal(checkRestore(ddl+"INSERT INTO parent VALUES ('ok'); INSERT INTO child VALUES ('ok');",['parent','child']).integrity,'ok');
});
test('a failed synthetic export cannot leave a plaintext dump or an encrypted success file',()=>{
  const dir=mkdtempSync(join(tmpdir(),'cake-invalid-export-'));
  try {
    const scratch=join(dir,'scratch'),wr=join(dir,'node_modules/wrangler/bin');
    mkdirSync(scratch);mkdirSync(wr,{recursive:true});
    const ddl=REQUIRED_TABLES.filter(t=>t!=='uploads'&&t!=='enquiries').map(t=>'CREATE TABLE "'+t+'" (id TEXT);').join('\n')+
      "\nPRAGMA foreign_keys=OFF; CREATE TABLE enquiries(id TEXT PRIMARY KEY); CREATE TABLE uploads(enquiry_id TEXT REFERENCES enquiries(id)); INSERT INTO uploads VALUES ('missing');";
    writeFileSync(join(wr,'wrangler.js'),"require('node:fs').writeFileSync(process.argv[process.argv.indexOf('--output')+1],"+JSON.stringify(ddl)+");");
    const result=spawnSync(process.execPath,[fileURLToPath(new URL('../scripts/backup.ts',import.meta.url)),'export','invalid.ckbak','--local'],{cwd:dir,env:{...process.env,TMPDIR:scratch,TEMP:scratch,TMP:scratch,BACKUP_PASSPHRASE:pass},encoding:'utf8',timeout:15000});
    assert.equal(result.status,1,result.stdout+result.stderr);
    assert.match(result.stderr,/foreign.key/i);
    assert.deepEqual(readdirSync(scratch),[],'plain temporary export removed');
    assert.ok(!readdirSync(dir).includes('invalid.ckbak'));
  } finally {rmSync(dir,{recursive:true,force:true});}
});


test('reapply refuses to overwrite either the source dump or an existing recovery candidate',()=>{
  const dir=mkdtempSync(join(tmpdir(),'cake-recovery-output-'));
  try{
    const dump=join(dir,'original.sql'), ledger=join(dir,'ledger.txt'), out=join(dir,'restored.sql');
    const sql="CREATE TABLE enquiries(public_reference TEXT,payload_json TEXT);";
    writeFileSync(dump,sql);writeFileSync(ledger,'# no synthetic erasures\n');writeFileSync(out,'existing candidate');
    const cli=fileURLToPath(new URL('../scripts/reapply-erasures.ts',import.meta.url));
    for(const destination of [dump,out]){
      const result=spawnSync(process.execPath,[cli,'--dump',dump,'--ledger',ledger,'--out',destination],{encoding:'utf8',timeout:15000});
      assert.equal(result.status,1);
    }
    assert.equal(readFileSync(dump,'utf8'),sql);
    assert.equal(readFileSync(out,'utf8'),'existing candidate');
    const fresh=join(dir,'fresh.sql');
    const result=spawnSync(process.execPath,[cli,'--dump',dump,'--ledger',ledger,'--out',fresh],{encoding:'utf8',timeout:15000});
    assert.equal(result.status,0,result.stdout+result.stderr);
    assert.match(readFileSync(fresh,'utf8'),/Erasures re-applied/);
  }finally{rmSync(dir,{recursive:true,force:true});}
});
