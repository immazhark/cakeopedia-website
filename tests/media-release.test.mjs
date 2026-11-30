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
async function run(markup) {
  const dist = mkdtempSync(join(tmpdir(), 'cake-media-release-'));
  try {
    for (const dir of ['atelier/img','brand']) {
      mkdirSync(join(dist,dir), {recursive:true});
      writeFileSync(join(dist,dir,'cake.webp'), image);
    }
    writeFileSync(join(dist,'index.html'), markup);
    return spawnSync(process.execPath, [script], {env:{...process.env,DIST:dist},encoding:'utf8',timeout:15000});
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
