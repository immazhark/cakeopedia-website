import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { classifyReviewImages } from '../scripts/review-image-lib.mjs';
import * as review from '../scripts/review-image-lib.mjs';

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

test('complete 12-case post-Studio review is accepted, not tied to the retired 15-case matrix', () => {
  const plan = Array.from({length:12}, (_, i) => ({name:`case-${i}`}));
  const cases = plan.map(({name}) => ({name, media:{complete:true}}));
  assert.equal(review.isCompleteReview(plan, cases), true);
});
test('incomplete, duplicate, unexpected, and empty evidence never passes', () => {
  const plan = [{name:'a'}, {name:'b'}];
  const a = {name:'a', media:{complete:true}}, b = {name:'b', media:{complete:true}};
  assert.equal(review.isCompleteReview(plan,[a]),false);
  assert.equal(review.isCompleteReview(plan,[a,a]),false);
  assert.equal(review.isCompleteReview(plan,[a,{...b,name:'c'}]),false);
  assert.equal(review.isCompleteReview(plan,[a,{...b,media:{complete:false}}]),false);
  assert.equal(review.isCompleteReview([],[]),false);
  assert.equal(review.isCompleteReview([plan[0],plan[0]],[a,a]),false);
  assert.equal(review.isCompleteReview(plan,[b,a]),true);
});
test('capture plan covers updated owner pages and additional representative viewport widths without duplicates', () => {
  const plan = review.reviewCapturePlan();
  assert.equal(new Set(plan.map(c=>c.name)).size,plan.length);
  for(const width of [320,390,1440]) for(const path of ['/','/collections/','/menu/','/enquiry/','/size-guide/','/cake-care/','/how-it-works/']) assert.ok(plan.some(c=>c.width===width && c.path===path),`${width} ${path}`);
  for(const width of [360,375,412,430,768]) for(const path of ['/','/menu/']) assert.ok(plan.some(c=>c.width===width && c.path===path),`${width} ${path}`);
  for (const width of [320,390,1440]) {
    assert.ok(plan.some(c=>c.width===width && c.path==='/enquiry/' && c.mode==='dev'));
    assert.ok(plan.some(c=>c.width===width && c.path==='/enquiry/' && c.mode==='preview' && c.name.endsWith('-enquiry-closed')));
  }
  assert.ok(plan.every(c=>c.mode===(c.path==='/enquiry/'&&!c.name.endsWith('-closed')?'dev':'preview')));
});
