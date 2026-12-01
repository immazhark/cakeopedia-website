import assert from 'node:assert/strict';
import { test } from 'node:test';
import { win32, posix } from 'node:path';
import { mirrorArgs, isLocalConfig, cleanBuildEnvironment, assertDisjointMirror, assertStagingVerification, closedStagingChecks } from '../scripts/verify-clean-policy.mjs';
test('disposable mirror excludes private configs, raw assets, session profiles and backup files', () => {
  const args = mirrorArgs('source','destination');
  assert.deepEqual(args.slice(0,4),['source','destination','/MIR','/XJ']);
  const dirs = args.slice(args.indexOf('/XD')+1,args.indexOf('/XF'));
  const files = args.slice(args.indexOf('/XF')+1);
  for (const name of ['private','private-data','raw-assets','originals','backups','exports','cakeopedia-smoke-profile','staging-smoke-out']) assert.ok(dirs.includes(name),name);
  for (const name of ['.env.*','.dev.vars.*','wrangler.staging.jsonc','wrangler.production.jsonc','*.ckbak','*.pem','*.db']) assert.ok(files.includes(name),name);
  assert.ok(!dirs.includes('public') && !dirs.includes('media'),'approved generated media still available');
});
test('stale root configs are identified without targeting the checked-in local template', () => {
  for(const name of ['.env','.env.staging','.ENV.PRODUCTION','.dev.vars','.dev.vars.local','wrangler.staging.jsonc','wrangler.production.jsonc']) assert.ok(isLocalConfig(name),name);
  for(const name of ['wrangler.local.jsonc','wrangler.production.example.jsonc','public','package.json']) assert.ok(!isLocalConfig(name),name);
});
test('clean verification cannot inherit publication flags, catalogue network fetches or image bypasses', () => {
  const input = {PATH:'fixture',SystemRoot:'fixture',PUBLIC_SITE_ENV:'production',PUBLIC_ENQUIRY_FORM:'on',public_turnstile_site_key:'test',CATALOGUE_URL:'https://example.invalid',SKIP_IMAGE_CHECK:'1',REVIEW_ALLOW_MISSING_LEGACY:'1'};
  assert.deepEqual(cleanBuildEnvironment(input),{PATH:'fixture',SystemRoot:'fixture'});
  assert.equal(input.PUBLIC_SITE_ENV,'production');
});

test('mirror roots must be absolute and disjoint, including case-insensitive Windows paths', () => {
  for (const [source,destination] of [['C:\\repo','c:\\REPO'],['C:\\repo','C:\\repo\\build'],['C:\\repo\\child','C:\\repo'],['C:\\repo','C:\\repo\\..\\repo'],['repo','C:\\build']]) {
    assert.throws(()=>assertDisjointMirror(source,destination,win32),/mirror roots/i);
  }
  assert.doesNotThrow(()=>assertDisjointMirror('C:\\repo','C:\\repo-build',win32));
  assert.doesNotThrow(()=>assertDisjointMirror('C:\\repo','D:\\build',win32));
  assert.throws(()=>assertDisjointMirror('/checkout','/checkout/build',posix),/mirror roots/i);
  assert.doesNotThrow(()=>assertDisjointMirror('/checkout','/tmp/cakeopedia-build',posix));
});
test('staging candidate build requires the complete verification command', () => {
  for (const args of [['echo','ok'],['npm','run','check'],['npm','run','verify','&&','echo','ok']]) assert.throws(()=>assertStagingVerification('1',args),/full verification/i);
  for (const args of [[],['npm','run','verify']]) assert.doesNotThrow(()=>assertStagingVerification('1',args));
  assert.doesNotThrow(()=>assertStagingVerification(undefined,['npm','run','check']));
});


test('staging candidate checks the actual closed build and strict media in order', () => {
  const steps = [];
  closedStagingChecks((command,env) => steps.push({command,env}), {
    PATH:'fixture', PUBLIC_SITE_ENV:'production', PUBLIC_ENQUIRY_FORM:'on', DIST:'other-output',
    SKIP_IMAGE_CHECK:'1', REVIEW_ALLOW_MISSING_LEGACY:'1', CATALOGUE_URL:'https://example.invalid'
  });
  assert.deepEqual(steps.map(x=>x.command),['npx astro build --mode staging','node --test tests/build.test.mjs','npm run check:media']);
  for (const step of steps) assert.deepEqual(step.env,{PATH:'fixture',DIST:'dist',PUBLIC_SITE_ENV:'staging',PUBLIC_ENQUIRY_FORM:'off'});
});
test('failure at any final staging check prevents completion', () => {
  for(const failure of [0,1,2]) {
    const calls=[];
    assert.throws(()=>closedStagingChecks((cmd)=>{calls.push(cmd); if(calls.length===failure+1) throw Error('synthetic gate failure');},{}),/synthetic gate failure/);
    assert.equal(calls.length,failure+1);
  }
});
