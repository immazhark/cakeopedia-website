import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { classifyReviewImages } from '../scripts/review-image-lib.mjs';

test('CI evidence explicitly reports missing legacy assets but strict review refuses them', () => {
  const rows = [
    {path:'/atelier/img/cut-blush.webp', ready:true},
    {path:'/media/img/pink-rose-crown-800.avif', ready:false},
    {path:'/brand/badge-320.webp', ready:false},
    {path:'/other/image.png', ready:false},
  ];
  assert.deepEqual(classifyReviewImages(rows), { missingLegacy:['/media/img/pink-rose-crown-800.avif'], missingRequired:['/brand/badge-320.webp','/other/image.png'], complete:false });
  assert.deepEqual(classifyReviewImages(rows.slice(0,2),true), {missingLegacy:['/media/img/pink-rose-crown-800.avif'], missingRequired:['/media/img/pink-rose-crown-800.avif'], complete:false});
  assert.equal(classifyReviewImages(rows.slice(0,1)).complete,true);
});
test('hero entrance animation never hides the cake or primary heading at first paint', () => {
  const css=readFileSync(new URL('../src/styles/couture.css',import.meta.url),'utf8');
  for(const name of ['c-settle','c-fup']) {
    const rule=new RegExp('@keyframes '+name+'\\{from\\{([^}]+)\\}').exec(css);
    assert.ok(rule,name);
    assert.doesNotMatch(rule[1],/opacity\s*:\s*0(?:[;}]|$)/,name);
  }
});
