import assert from 'node:assert/strict';
import { test } from 'node:test';
import { smokeOptions, assertSmokeHealth } from '../scripts/staging-smoke-options.mjs';
const stage = 'https://cakeopedia-staging.mazharkhan-it.workers.dev';
const prod = 'https://cakeopedia.com';
test('default is closed staging, without writes or mail', () => {
  assert.deepEqual(smokeOptions({}), { base:stage, mode:'closed', staging:true, publish:false, mail:false });
});
test('only explicit staging authorization permits positive writes', () => {
  for (const env of [{MODE:'open'}, {PUBLISH:'1'}, {MAIL:'1'}, {MODE:'typo'}, {BASE:'https://example.com'}, {BASE:stage+'/admin'}, {BASE:prod}, {BASE:prod,MODE:'open',CONFIRM_STAGING_WRITES:'1'}, {BASE:prod,MODE:'closed',MAIL:'1',CONFIRM_STAGING_WRITES:'1'}, {MODE:'open',MAIL:'1',CONFIRM_STAGING_WRITES:'1'}]) assert.throws(()=>smokeOptions(env));
  assert.equal(smokeOptions({MODE:'open',CONFIRM_STAGING_WRITES:'1'}).mode,'open');
  assert.equal(smokeOptions({MODE:'closed',PUBLISH:'1',CONFIRM_STAGING_WRITES:'1'}).publish,true);
  assert.equal(smokeOptions({BASE:prod,MODE:'closed'}).staging,false);
});
test('unexpected remote capabilities abort before the smoke probes', () => {
  const closed=smokeOptions({}), open=smokeOptions({MODE:'open',CONFIRM_STAGING_WRITES:'1'});
  assert.doesNotThrow(()=>assertSmokeHealth(closed,{intakeEnabled:false,adminEnabled:true}));
  assert.doesNotThrow(()=>assertSmokeHealth(open,{intakeEnabled:true,adminEnabled:true}));
  for (const h of [{},{intakeEnabled:true,adminEnabled:true},{intakeEnabled:false,adminEnabled:false}]) assert.throws(()=>assertSmokeHealth(closed,h));
  assert.throws(()=>assertSmokeHealth(open,{intakeEnabled:false,adminEnabled:true}));
});
