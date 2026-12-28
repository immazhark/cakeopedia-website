import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('../scripts/prod-preflight.mjs', import.meta.url));
function run({ config = {}, output = 'closed', robots = 'production', malformed = false, stageConfig = {}, stageSiteKey = 'synthetic-stage-sitekey', mediaDist }: { config?: object; output?: string; robots?: string; malformed?: boolean; stageConfig?: object; stageSiteKey?: string; mediaDist?: string } = {}) {
  const cwd = mkdtempSync(join(tmpdir(), 'cake-preflight-'));
  const write = (p: string, s: string) => writeFileSync(join(cwd, p), s);
  const prod = {
    name: 'cakeopedia', main: 'worker/index.ts', workers_dev: false, preview_urls: false,
    vars: { SITE_ORIGIN: 'https://cakeopedia.com', ACCESS_ISSUER: 'https://synthetic.cloudflareaccess.com',
      ACCESS_AUD: 'synthetic-production-aud', OPERATORS: 'owner@example.invalid', LIVE_ENABLED: '0', ADMIN_ENABLED: '1',
      NOTIFICATIONS_ENABLED: '0', RATE_CLEANUP_ENABLED: '1', UPLOAD_CLEANUP_ENABLED: '1' },
    d1_databases: [{ binding: 'DB', database_id: 'synthetic-prod' }],
    r2_buckets: [{ binding: 'UPLOADS', bucket_name: 'synthetic-prod-bucket' }, { binding: 'GALLERY', bucket_name: 'synthetic-prod-gallery' }],
    assets: { directory: './dist', binding: 'ASSETS', run_worker_first: ['/api/*', '/admin/api/*', '/health', '/media/video/*', '/atelier/video/*'] },
    ...config,
  };
  try {
    write('wrangler.production.jsonc', malformed ? '{"invalid":"synthetic-private-marker",oops}' : JSON.stringify(prod));
    write('wrangler.staging.jsonc', JSON.stringify({ ...prod, name: 'cakeopedia-staging', vars: { ...prod.vars, SITE_ORIGIN: 'https://cakeopedia-staging.mazharkhan-it.workers.dev', ACCESS_AUD: 'synthetic-stage-aud' }, d1_databases: [{ binding: 'DB', database_id: 'synthetic-stage' }], r2_buckets: [{ binding: 'UPLOADS', bucket_name: 'synthetic-stage-bucket' }], ...stageConfig }));
    write('.env.production', 'PUBLIC_SITE_ENV=production\nPUBLIC_TURNSTILE_SITE_KEY=synthetic-production-sitekey\n');
    write('.env.staging', `PUBLIC_TURNSTILE_SITE_KEY=${stageSiteKey}\n`);
    if (output !== 'missing') {
      mkdirSync(join(cwd, 'dist/enquiry'), { recursive: true });
      write('dist/_headers', '/*\n  Strict-Transport-Security: max-age=86400\n/admin/*\n  X-Robots-Tag: noindex, nofollow\n');
      write('dist/index.html', '<link rel="canonical" href="https://cakeopedia.com/">');
      mkdirSync(join(cwd, 'dist/privacy'), { recursive: true });
      write('dist/privacy/index.html', '<h1>Synthetic approved notice</h1>'); // F03: a passing candidate needs an approved, indexable notice
      write('dist/enquiry/index.html', output === 'open' ? '<h1>Tell us about your cake.</h1><form id="wiz-form"></form>' : '<h1>Online enquiries are opening soon</h1>' + (output === 'stale-copy' ? '<p>your style, occasion, date and ideas</p>' : '<p>your date, serving size, flavour and theme, up to three optional inspiration pictures and additional comments</p>') + (output === 'other-form' ? '<form id="other"></form>' : output === 'file-input' ? '<input TYPE="file">' : output === 'unquoted-file-input' ? '<input type=file>' : ''));
      write('dist/robots.txt', robots === 'production' ? 'User-agent: *\nAllow: /\nDisallow: /api/\nDisallow: /admin/\nSitemap: https://cakeopedia.com/sitemap.xml\n' : 'User-agent: *\nDisallow: /\n');
      write('dist/sitemap.xml', '<urlset><url><loc>https://cakeopedia.com/</loc></url></urlset>');
    }
    mkdirSync(join(cwd, 'other-dist'));
    const env = { ...process.env };
    delete env.DIST;
    if (mediaDist !== undefined) env.DIST = mediaDist;
    return spawnSync(process.execPath, [script], { cwd, env, encoding: 'utf8' });
  } finally { rmSync(cwd, { recursive: true, force: true }); }
}
test('a closed synthetic production candidate passes local preflight', () => {
  const r = run();
  assert.equal(r.status, 0, r.stdout + r.stderr);
});
test('missing build fails preflight', () => {
  const r = run({ output: 'missing' });
  assert.equal(r.status, 1, r.stdout + r.stderr);
});
test('alternate preview host must be explicitly disabled', () => {
  const r = run({ config: { preview_urls: true } });
  assert.equal(r.status, 1, r.stdout + r.stderr);
  assert.match(r.stdout, /FAIL.*preview/i);
});
test('a closed candidate cannot carry a route that would attach the public domain on deploy', () => {
  for (const config of [{ routes: [{ pattern: 'cakeopedia.com', custom_domain: true }] }, { route: 'cakeopedia.com/*' }]) {
    const r = run({ config });
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(r.stdout, /FAIL.*public domain/i);
  }
});
test('a stale open enquiry build cannot pass the closed release gate', () => {
  const r = run({ output: 'open' });
  assert.equal(r.status, 1, r.stdout + r.stderr);
  assert.match(r.stdout, /FAIL.*enquiry/i);
});
test('preview robots cannot pass production preflight', () => {
  const r = run({ robots: 'preview' });
  assert.equal(r.status, 1, r.stdout + r.stderr);
});
test('wrong D1 or R2 binding names and absent Worker API routing are rejected', () => {
  for (const config of [
    { d1_databases: [{ binding: 'WRONG', database_id: 'synthetic-prod' }] },
    { r2_buckets: [{ binding: 'WRONG', bucket_name: 'synthetic-prod-bucket' }] },
    { assets: { directory: './dist', binding: 'ASSETS', run_worker_first: ['/media/video/*'] } },
  ]) {
    const r = run({ config });
    assert.equal(r.status, 1, r.stdout + r.stderr);
  }
});

test('a candidate with only the legacy video route cannot pass Atelier video release preflight', () => {
  const r = run({ config: { assets: { directory: './dist', binding: 'ASSETS', run_worker_first: ['/api/*', '/admin/api/*', '/health', '/media/video/*'] } } });
  assert.equal(r.status, 1, r.stdout + r.stderr);
  assert.match(r.stdout, /FAIL.*video|FAIL.*Worker routes/i);
});


test('preflight rejects wrong worker entry, different artifact directory, or shadowing route exclusions',()=>{
  for(const config of [
    {main:'worker/local.ts'},
    {assets:{directory:'./other-dist',binding:'ASSETS',run_worker_first:['/api/*','/admin/api/*','/health','/media/video/*','/atelier/video/*']}},
    {assets:{directory:'./dist',binding:'ASSETS',run_worker_first:['/api/*','/admin/api/*','/health','/media/video/*','/atelier/video/*','!/api/enquiries']}},
    {name:'cakeopedia-staging'},
  ]){
    const r=run({config});
    assert.equal(r.status,1,r.stdout+r.stderr);
  }
});
test('malformed private configuration emits only a redacted diagnostic',()=>{
  const r=run({malformed:true});
  assert.equal(r.status,1);
  assert.match(r.stdout,/FAIL.*configuration/i);
  assert.doesNotMatch(r.stdout+r.stderr,/synthetic-private-marker|SyntaxError/);
});

for (const [label, stageConfig, expected] of [
  ['missing Access audience', { vars: { ACCESS_ISSUER: 'https://synthetic.cloudflareaccess.com' } }, /FAIL.*ACCESS_AUD/],
  ['missing D1', { d1_databases: [] }, /FAIL.*D1/],
  ['missing R2', { r2_buckets: [] }, /FAIL.*R2/],
  ['placeholder D1', { d1_databases: [{ binding: 'DB', database_id: 'REPLACE_WITH_DATABASE_ID' }] }, /FAIL.*D1/],
  ['wrong R2 binding', { r2_buckets: [{ binding: 'OTHER', bucket_name: 'synthetic-stage-bucket' }] }, /FAIL.*R2/],
  ['shared D1 behind another binding', { d1_databases: [{ binding: 'DB', database_id: 'synthetic-stage' }, { binding: 'OTHER', database_id: 'synthetic-prod' }] }, /FAIL.*D1/],
] as const) {
  test('preflight rejects staging ' + label, () => {
    const r = run({ stageConfig });
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(r.stdout, expected);
  });
}
test('preflight rejects missing staging Turnstile site key', () => {
  const r = run({ stageSiteKey: '' });
  assert.equal(r.status, 1, r.stdout + r.stderr);
  assert.match(r.stdout, /FAIL.*Turnstile/);
});


test('preflight rejects an alternate media audit directory, even when it exists', () => {
  for (const mediaDist of ['other-dist', '', 'missing-dist']) {
    const r = run({ mediaDist });
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(r.stdout, /FAIL.*media check DIST/);
  }
});
test('preflight accepts an explicit media directory matching the reviewed artifact', () => {
  const r = run({ mediaDist: './dist' });
  assert.equal(r.status, 0, r.stdout + r.stderr);
});


test('production preflight rejects the wrong staging identity and disabled administration', () => {
  const wrong = run({ stageConfig: { name: 'unrelated-worker' } });
  assert.equal(wrong.status, 1, wrong.stdout + wrong.stderr);
  assert.match(wrong.stdout, /FAIL.*Worker names/);
  const wrongOrigin = run({ stageConfig: { vars: { ACCESS_ISSUER: 'https://synthetic.cloudflareaccess.com', ACCESS_AUD: 'synthetic-stage-aud', SITE_ORIGIN: 'https://unrelated.example.invalid' } } });
  assert.equal(wrongOrigin.status, 1, wrongOrigin.stdout + wrongOrigin.stderr);
  assert.match(wrongOrigin.stdout, /FAIL.*staging SITE_ORIGIN/);
  const disabledAdmin = run({ config: { vars: { SITE_ORIGIN: 'https://cakeopedia.com', ACCESS_ISSUER: 'https://synthetic.cloudflareaccess.com', ACCESS_AUD: 'synthetic-production-aud', OPERATORS: 'owner@example.invalid', LIVE_ENABLED: '0', ADMIN_ENABLED: '0', NOTIFICATIONS_ENABLED: '0', RATE_CLEANUP_ENABLED: '1', UPLOAD_CLEANUP_ENABLED: '1' } } });
  assert.equal(disabledAdmin.status, 1, disabledAdmin.stdout + disabledAdmin.stderr);
  assert.match(disabledAdmin.stdout, /FAIL.*administration/);
});
test('closed build rejects any enquiry form, file input or stale owner copy', () => {
  for (const output of ['other-form','file-input','unquoted-file-input','stale-copy']) {
    const result = run({ output });
    assert.equal(result.status, 1, result.stdout + result.stderr);
    assert.match(result.stdout, /FAIL.*built enquiry page/);
  }
});

for (const [label, r2_buckets] of [
  ['no GALLERY binding', [{ binding: 'UPLOADS', bucket_name: 'synthetic-prod-bucket' }]],
  ['GALLERY sharing the private uploads bucket', [{ binding: 'UPLOADS', bucket_name: 'synthetic-prod-bucket' }, { binding: 'GALLERY', bucket_name: 'synthetic-prod-bucket' }]],
  ['GALLERY on a staging bucket', [{ binding: 'UPLOADS', bucket_name: 'synthetic-prod-bucket' }, { binding: 'GALLERY', bucket_name: 'synthetic-stage-bucket' }]],
] as const) {
  test('preflight rejects production with ' + label, () => {
    const r = run({ config: { r2_buckets } });
    assert.notEqual(r.status, 0); assert.match(r.stdout, /FAIL.*(GALLERY|UPLOADS)/);
  });
}
