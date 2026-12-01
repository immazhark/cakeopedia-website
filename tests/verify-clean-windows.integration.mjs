// Real Windows filesystem/Robocopy integration. All data are synthetic and confined to a fresh temporary directory.
// This suite intentionally needs no dependencies, owner media, account access, or network.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, rmSync, symlinkSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const runner = fileURLToPath(new URL('../scripts/verify-clean.mjs', import.meta.url));
const put = (root, file, text = 'synthetic fixture') => {
  const full = join(root, file);
  mkdirSync(dirname(full), { recursive: true });
  writeFileSync(full, text);
};
function run(source, parent, args = ['node', 'probe.cjs'], extra = {}) {
  const env = { ...process.env, LOCALAPPDATA: parent, PUBLIC_SITE_ENV: 'production',
    PUBLIC_ENQUIRY_FORM: 'on', CATALOGUE_URL: 'https://example.invalid', SKIP_IMAGE_CHECK: '1',
    REVIEW_ALLOW_MISSING_LEGACY: '1', ...extra };
  if (!Object.hasOwn(extra, 'STAGING_BUILD')) delete env.STAGING_BUILD;
  return spawnSync(process.execPath, [runner, ...args], { cwd: source, env, encoding: 'utf8', timeout: 30000 });
}
const diagnostic = r => String(r.error ?? '') + '\n' + r.stdout + '\n' + r.stderr;

test('Windows Robocopy preserves approved derivatives and source, excludes private files, and clears stale root configs', () => {
  assert.equal(process.platform, 'win32', 'requires the real Windows runner');
  const root = mkdtempSync(join(tmpdir(), 'cake-mirror-'));
  try {
    const source = join(root, 'source'), parent = join(root, 'appdata'), dest = join(parent, 'cakeopedia-build');
    mkdirSync(source, { recursive: true });
    const lock = '{"name":"synthetic-fixture","lockfileVersion":3}';
    put(source, 'package-lock.json', lock);
    // Seed the disposable dependency stamp to exercise the real copy and command path without npm or network.
    put(dest, 'node_modules/.lock-stamp', lock);
    const excluded = ['.env.production','.dev.vars.local','wrangler.staging.jsonc','wrangler.production.jsonc',
      'private/fixture.json','private-data/fixture.json','raw-assets/photo.raw','originals/photo.raw',
      'backups/fixture.ckbak','exports/fixture.db','cakeopedia-smoke-profile/Cookies',
      'staging-smoke-out/screenshot.png','fixture.pem','fixture.ckbak','fixture.sqlite3'];
    for (const f of excluded) put(source,f);
    put(dest, '.env.staging', 'synthetic stale config');
    put(dest, '.dev.vars.local', 'synthetic stale config');
    put(dest, 'wrangler.production.jsonc', 'synthetic stale config');
    put(source, 'wrangler.local.jsonc');
    put(source, 'public/media/fixture.webp');
    put(source, 'probe.cjs', `const assert=require('node:assert/strict');
const fs=require('node:fs');
for(const k of ['PUBLIC_SITE_ENV','PUBLIC_ENQUIRY_FORM','CATALOGUE_URL','SKIP_IMAGE_CHECK','REVIEW_ALLOW_MISSING_LEGACY']) assert.equal(process.env[k],undefined,k);
fs.writeFileSync('probe-result.txt','verified');`);
    const result = run(source,parent);
    assert.equal(result.status,0,diagnostic(result));
    assert.equal(readFileSync(join(dest,'probe-result.txt'),'utf8'),'verified');
    assert.equal(readFileSync(join(dest,'public/media/fixture.webp'),'utf8'),'synthetic fixture');
    assert.ok(existsSync(join(dest,'wrangler.local.jsonc')));
    for (const f of excluded) {
      assert.ok(!existsSync(join(dest,f)), 'must not copy '+f);
      assert.equal(readFileSync(join(source,f),'utf8'),'synthetic fixture','source remains unchanged: '+f);
    }
    assert.ok(!existsSync(join(dest,'.env.staging')));
    assert.ok(!existsSync(join(source,'probe-result.txt')));
  } finally { rmSync(root,{recursive:true,force:true}); }
});

test('Windows runner rejects overlapping and redirected mirror roots before modifying sentinel files', () => {
  const root=mkdtempSync(join(tmpdir(),'cake-mirror-guard-'));
  try {
    const equal=join(root,'cakeopedia-build');
    put(equal,'.env.production','preserve source');
    const overlap=run(equal,root);
    assert.notEqual(overlap.status,0,diagnostic(overlap));
    assert.match(overlap.stderr,/absolute and disjoint/i);
    assert.equal(readFileSync(join(equal,'.env.production'),'utf8'),'preserve source');
    const source=join(root,'source'), parent=join(root,'appdata'), target=join(root,'target');
    put(source,'sentinel.txt');
    put(target,'.env.production','preserve target');
    mkdirSync(parent,{recursive:true});
    symlinkSync(target,join(parent,'cakeopedia-build'),'junction');
    const redirect=run(source,parent);
    assert.notEqual(redirect.status,0,diagnostic(redirect));
    assert.match(redirect.stderr,/must not redirect/i);
    assert.equal(readFileSync(join(target,'.env.production'),'utf8'),'preserve target');
  } finally { rmSync(root,{recursive:true,force:true}); }
});

test('staging build refuses a custom partial check before copying or deleting anything', () => {
  const root=mkdtempSync(join(tmpdir(),'cake-mirror-staging-'));
  try {
    const source=join(root,'source'), parent=join(root,'appdata');
    put(source,'sentinel.txt');
    mkdirSync(parent,{recursive:true});
    const r=run(source,parent,['echo','synthetic'],{STAGING_BUILD:'1'});
    assert.notEqual(r.status,0,diagnostic(r));
    assert.match(r.stderr,/requires full verification/i);
    assert.ok(!existsSync(join(parent,'cakeopedia-build')));
    assert.ok(existsSync(join(source,'sentinel.txt')));
  } finally { rmSync(root,{recursive:true,force:true}); }
});
