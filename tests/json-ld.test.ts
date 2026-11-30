import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { serializeJsonLd } from '../src/data/json-ld.ts';
import { buildFaq } from '../src/data/faq.ts';
import { defaultCatalogue, parseCatalogue } from '../src/data/catalogue.ts';

test('catalogue-derived FAQ data round-trips without literal HTML script delimiters',()=>{
  const marker='</ScRiPt><script>synthetic_marker</script>';
  const cat=parseCatalogue({...defaultCatalogue,celebrationFlavours:[marker]});
  const payload={mainEntity:buildFaq(cat),text:'< & > \u2028 \u2029'};
  const json=serializeJsonLd(payload);
  assert.doesNotMatch(json,/[<>&\u2028\u2029]/u);
  assert.deepEqual(JSON.parse(json),payload);
});
test('every raw JSON-LD injection in Base uses the safe serializer',()=>{
  const source=readFileSync(new URL('../src/layouts/Base.astro',import.meta.url),'utf8');
  const tags=[...source.matchAll(/<script type="application\/ld\+json" set:html=\{([^}]+)\}/g)];
  assert.equal(tags.length,3);
  for(const tag of tags)assert.match(tag[1]!,/^serializeJsonLd\(/);
});
