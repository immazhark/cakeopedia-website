import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { encryptBackup } from '../scripts/backup-lib.ts';
import { putObject } from '../scripts/backup-upload-lib.ts';

const pass = 'synthetic-backup-cli-only-test-phrase';
const cli = fileURLToPath(new URL('../scripts/backup.ts', import.meta.url));
test('upload CLI refuses arbitrary plaintext and forged or damaged encrypted envelopes before credential lookup', () => {
  const dir = mkdtempSync(join(tmpdir(), 'cake-backup-upload-'));
  try {
    const valid = encryptBackup(Buffer.from('synthetic'), pass);
    const damaged = Buffer.from(valid); damaged[damaged.length - 1] = damaged[damaged.length - 1]! ^ 1;
    for (const body of [Buffer.from('synthetic private text'), Buffer.concat([Buffer.from('CKBK1'), Buffer.alloc(60)]), damaged, encryptBackup(Buffer.from('synthetic'), pass + '-different')]) {
      const p = join(dir, 'candidate.ckbak'); writeFileSync(p, body);
      const result = spawnSync(process.execPath, [cli, 'upload', p, 'backups/test.ckbak'], {
        env: { ...process.env, LOCALAPPDATA: dir, BACKUP_PASSPHRASE: pass, BACKUP_S3_ENDPOINT: '' }, encoding: 'utf8', timeout: 10000,
      });
      assert.equal(result.status, 1);
      assert.match(result.stderr, /Refusing to upload: encrypted backup authentication failed/);
      assert.doesNotMatch(result.stderr, /Credential file missing|synthetic private text/);
    }
    // A correctly authenticated envelope reaches the credential gate; no network is used.
    const p = join(dir, 'valid.ckbak'); writeFileSync(p, valid);
    const result = spawnSync(process.execPath, [cli, 'upload', p, 'backups/test.ckbak'], {
      env: { ...process.env, LOCALAPPDATA: dir, BACKUP_PASSPHRASE: pass, BACKUP_S3_ENDPOINT: '' }, encoding: 'utf8', timeout: 10000,
    });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /Credential file missing/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
test('backup transport rejects plaintext HTTP, embedded credentials and query or fragment endpoints before signing', async () => {
  let called = 0;
  const f = (async () => { called++; return new Response(null, { status: 200 }); }) as unknown as typeof fetch;
  for (const endpoint of ['http://example.invalid', 'https://user:pass@example.invalid', 'https://example.invalid/?query=1', 'https://example.invalid/#fragment']) {
    await assert.rejects(putObject({ endpoint, region: 'test', bucket: 'test', accessKeyId: 'synthetic', secretAccessKey: 'synthetic' }, 'backups/test.ckbak', new Uint8Array(5), Date.now(), f), /HTTPS endpoint/);
  }
  assert.equal(called, 0);
});
