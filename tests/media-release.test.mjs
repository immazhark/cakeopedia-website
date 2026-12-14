import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import sharp from 'sharp';

const script = fileURLToPath(new URL('../scripts/check-media.mjs', import.meta.url));
const image = await sharp({create:{width:24,height:32,channels:3,background:'#123456'}}).webp().toBuffer();
// The fixture dist doubles as cwd, so the script reads its own synthetic manifests from src/data/.
async function run(markup, { manifest = { images: {}, videos: {} }, files = {}, args = [], env = {} } = {}) {
  const dist = mkdtempSync(join(tmpdir(), 'cake-media-release-'));
  try {
    mkdirSync(join(dist, 'src', 'data'), { recursive: true });
    writeFileSync(join(dist, 'src', 'data', 'media-manifest.json'), JSON.stringify(manifest));
    writeFileSync(join(dist, 'src', 'data', 'gallery-approved.json'), '[]');
    for (const [f, bytes] of Object.entries(files)) { mkdirSync(join(dist, f, '..'), { recursive: true }); writeFileSync(join(dist, f), bytes); }
    for (const dir of ['atelier/img','brand']) {
      mkdirSync(join(dist,dir), {recursive:true});
      writeFileSync(join(dist,dir,'cake.webp'), image);
    }
    writeFileSync(join(dist,'index.html'), markup);
    return spawnSync(process.execPath, [script, ...args], {cwd:dist,env:{...process.env,SKIP_IMAGE_CHECK:'',...env,DIST:dist},encoding:'utf8',timeout:15000});
  } finally { rmSync(dist,{recursive:true,force:true}); }
}
const valid = '<img src="/atelier/img/cake.webp" width="24" height="32" alt="Cake" srcset="/atelier/img/cake.webp 24w" sizes="24px">';
test('strict media release accepts valid Atelier and decorative brand image markup', async()=>{
  const r=await run(valid+'<img src="/brand/cake.webp" alt="" width="24" height="32" loading="lazy">');
  assert.equal(r.status,0,r.stdout+r.stderr);
});
for (const [name, markup, expected] of [
  ['missing Atelier alt', valid.replace(' alt="Cake"',''), /missing alt/],
  ['missing brand alt', valid+'<img src="/brand/cake.webp" width="24" height="32">', /missing alt/],
  ['zero dimensions', valid.replace('width="24"','width="0"'), /positive/],
  ['incorrect responsive width', valid.replace('24w','25w'), /descriptor 25w but file is 24px/],
  ['missing sizes', valid.replace(' sizes="24px"',''), /srcset without sizes/],
  ['empty inventory', '<h1>No media</h1>', /No media references/],
]) {
  test('strict media release rejects '+name, async()=>{
    const r=await run(markup);
    assert.equal(r.status,1,r.stdout+r.stderr);
    assert.match(r.stdout+r.stderr,expected);
  });
}

// F01: the build must hold exactly the approved manifest's derivatives, each decodable; the count comes from the manifest.
const one = { images: { cake: { w: 24, h: 32, widths: [480, 800, 1280], bg: '#123456' } }, videos: {} };
const enc = { avif: (x) => x.avif(), webp: (x) => x.webp(), jpg: (x) => x.jpeg() };
const derivatives = Object.fromEntries(await Promise.all([480, 800, 1280].flatMap((w) => Object.entries(enc).map(async ([e, f]) =>
  [`media/img/cake-${w}.${e}`, await f(sharp({ create: { width: 24, height: 32, channels: 3, background: '#654321' } })).toBuffer()]))));
test('F01 media gate accepts the exact approved manifest and reports its derived count', async () => {
  const r = await run(valid, { manifest: one, files: derivatives });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /9 from the approved manifest \(10 present, 0 problems\)/);
});
for (const [name, files, expected] of [
  ['unavailable media (no media folder at all)', {}, /MISSING: \/media\/img\/cake-480\.avif/],
  ['one missing derivative', { ...derivatives, 'media/img/cake-800.webp': undefined }, /MISSING: \/media\/img\/cake-800\.webp/],
  ['a corrupt (truncated) derivative', { ...derivatives, 'media/img/cake-1280.jpg': derivatives['media/img/cake-1280.jpg'].subarray(0, 60) }, /CORRUPT: \/media\/img\/cake-1280\.jpg/],
  ['an unapproved extra file', { ...derivatives, 'media/img/stray-480.webp': image }, /UNAPPROVED: \/media\/img\/stray-480\.webp/],
]) {
  test('F01 media gate rejects ' + name, async () => {
    const r = await run(valid, { manifest: one, files: Object.fromEntries(Object.entries(files).filter(([, v]) => v)) });
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(r.stdout + r.stderr, expected);
  });
}
test('F01 SKIP_IMAGE_CHECK=1 skips only the postbuild hook, never the release gate', async () => {
  const skipped = await run(valid, { manifest: one, args: ['--postbuild'], env: { SKIP_IMAGE_CHECK: '1' } });
  assert.equal(skipped.status, 0, skipped.stdout + skipped.stderr);
  assert.match(skipped.stdout, /postbuild media gate skipped/);
  assert.equal((await run(valid, { manifest: one, args: ['--postbuild'] })).status, 1);
  assert.equal((await run(valid, { manifest: one, env: { SKIP_IMAGE_CHECK: '1' } })).status, 1);
});
