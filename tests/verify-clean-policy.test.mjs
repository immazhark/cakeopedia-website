import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mirrorArgs, isLocalConfig, cleanBuildEnvironment } from '../scripts/verify-clean-policy.mjs';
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
