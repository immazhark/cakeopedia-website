import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import sharp from 'sharp';
const dist = new URL('../dist/', import.meta.url);
const read = (p) => readFileSync(new URL(p, dist), 'utf8');

test('all owner-cleared media is shipped and listed: seven designs, two studio clips, the logo', () => {
  for (const f of ['blush-gold', 'blush-roses', 'wedding', 'red-roses', 'pink-roses', 'fruit', 'minis', 'cut-blush']) assert.ok(existsSync(new URL(`atelier/img/${f}.webp`, dist)), f);
  for (const f of ['minis-loop.mp4', 'minis-poster.jpg', 'heorshe-loop.mp4', 'heorshe-poster.jpg']) assert.ok(existsSync(new URL(`atelier/video/${f}`, dist)), f);
  assert.equal((read('collections/index.html').match(/data-open=/g) ?? []).length, 0, 'the hub lists three categories, not individual cakes');
  assert.match(read('index.html'), /brand\/badge-320\.webp/);
});

test('every Atelier page has one h1, a skip link, a labelled primary nav and no inline prototype copy', () => {
  for (const p of ['index', 'collections/index', 'how-it-works/index', 'saved/index', 'enquiry/index', 'enquiry-received/index']) {
    const html = read(`${p}.html`);
    assert.equal((html.match(/<h1[ >]/g) ?? []).length, 1, `${p}: one h1`);
    assert.match(html, /class="c-skip" href="#main"/);
    assert.match(html, /aria-label="Primary"/);
    assert.doesNotMatch(html, /Design prototype|Round 6 prototype|Nothing you enter is sent/);
  }
});

test('home keeps the Pinyon accent only on "every occasion.", has no Studio section and only the owner-approved ingredient wording', () => {
  const html = read('index.html');
  assert.match(html, /A cake for <span class="c-script">every occasion\.<\/span>/);
  assert.equal((html.match(/c-script/g) ?? []).length, 1);
  assert.doesNotMatch(html, /Studio|<video/);
  assert.match(html, /Made with kosher-certified ingredients\./);
  assert.doesNotMatch(html, /certified (kitchen|bakery)|allergy-safe|gluten-free|vegan|preservative-free/i);
});

test('no internal placeholder is published, and the restored arrangements appear on how-it-works and the confirmation', () => {
  for (const p of ['index', 'how-it-works/index', 'enquiry-received/index', 'faq/index', 'collections/index']) assert.doesNotMatch(read(`${p}.html`), /To confirm with the owner|to confirm with the owner/i, p);
  const how = read('how-it-works/index.html');
  assert.match(how, /same or next weekday/);
  assert.match(how, /Tech Ridge area in North Austin, 11 AM–4 PM[\s\S]*30-minute pickup window[\s\S]*running late/);
  assert.match(how, /extra charge/);
  assert.match(read('enquiry-received/index.html'), /same or next weekday/);
});


test('hero preload and image select the same responsive derivative without an unconditional original download', async () => {
  const html=read('index.html');
  const preload=html.match(/<link[^>]*rel="preload"[^>]*as="image"[^>]*>/)?.[0];
  const img=html.match(/<img[^>]*src="\/atelier\/img\/cut-blush\.webp"[^>]*>/)?.[0];
  assert.ok(preload && img);
  const attr=(tag,name)=>tag.match(new RegExp('\\s'+name+'="([^"]*)"'))?.[1];
  assert.equal(attr(preload,'imagesrcset'),attr(img,'srcset'));
  assert.equal(attr(preload,'imagesizes'),attr(img,'sizes'));
  assert.ok(attr(img,'srcset')?.includes('cut-blush-448.webp 448w'));
  assert.equal(attr(preload,'href'),undefined);
  const original=readFileSync(new URL('atelier/img/cut-blush.webp',dist));
  for(const w of [256,448]){
    const derivative=readFileSync(new URL('atelier/img/cut-blush-'+w+'.webp',dist));
    const meta=await sharp(derivative).metadata();
    assert.equal(meta.width,w); assert.equal(meta.hasAlpha,true); assert.ok(!meta.exif&&!meta.xmp&&!meta.icc);
    assert.ok(derivative.length<original.length,'smaller transfer');
    const baseline=await sharp(original).resize({width:w}).flatten({background:'#0E1711'}).raw().toBuffer();
    const actual=await sharp(derivative).flatten({background:'#0E1711'}).raw().toBuffer();
    assert.equal(actual.length,baseline.length);
    const mae=actual.reduce((sum,px,i)=>sum+Math.abs(px-baseline[i]),0)/actual.length;
    assert.ok(mae<4,'mean absolute pixel error '+mae);
  }
});


test('all public tab bars use the four meaningful icons in equal slots', () => {
  for (const p of ['index','collections/index','menu/index','how-it-works/index','enquiry/index','saved/index','faq/index']) {
    const html=read(p+'.html');
    const tab=html.match(/<nav[^>]*aria-label="Primary mobile"[^>]*>[\s\S]*?<\/nav>/)?.[0];
    assert.ok(tab,p);
    assert.deepEqual([...tab.matchAll(/data-icon="([^"]+)"/g)].map(m=>m[1]),['home','grid','enquiry','heart'],p);
    assert.equal((tab.match(/class="c-tab-icon"/g)??[]).length,4,p);
    for(const tag of tab.match(/<svg[^>]*>/g)??[]) {
      assert.match(tag,/width="24"/);assert.match(tag,/height="24"/);assert.match(tag,/stroke-width="1.65"/);assert.match(tag,/aria-hidden="true"/);assert.match(tag,/focusable="false"/);
    }
    assert.doesNotMatch(tab,/data-icon="design"|M4 20l4-1/);
  }
});


test('collection hierarchy highlights the section with accurate current-page semantics', () => {
  for(const [path,state] of [['collections/index.html','page'],['collections/floral/index.html','location'],['collections/custom-theme/index.html','location'],['collections/vintage/index.html','location']]){
    const html=read(path);
    const navs=[...html.matchAll(/<nav\b[^>]*>[\s\S]*?<\/nav>/g)].map(m=>m[0]).filter(n=>/class="[^"]*\bc-dnav\b|aria-label="Primary mobile"/.test(n));
    assert.equal(navs.length,2,path);
    for(const nav of navs){
      const current=[...nav.matchAll(/<a\b[^>]*aria-current="(?:page|location)"[^>]*>/g)].map(m=>m[0]);
      assert.equal(current.length,1,path);
      assert.match(current[0],/href="\/collections\/"/);
      assert.ok(current[0].includes('aria-current="'+state+'"'),path);
    }
  }
});
