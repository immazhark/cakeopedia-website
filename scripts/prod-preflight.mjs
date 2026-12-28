// Read-only production preflight: nothing is deployed or changed. Prints PASS/FAIL per check and exits 1 on any failure.
// Usage: node scripts/prod-preflight.mjs [distDir]    (run after a production build; first deploy is expected to be CLOSED)
// Secrets are never printed: only whether values exist and whether production differs from staging.
import { existsSync, readFileSync, realpathSync } from 'node:fs';
import { resolve } from 'node:path';
const strip = (s) => { let o = '', q = false; for (let i = 0; i < s.length; i++) { const c = s[i], n = s[i + 1]; if (q) { o += c; if (c.charCodeAt(0) === 92) o += s[++i] ?? ''; else if (c === '"') q = false; } else if (c === '"') { q = true; o += c; } else if (c === '/' && n === '/') { while (i < s.length && s[i] !== '\n') i++; } else o += c; } return o; };
const cfg = (f) => {
  if (!existsSync(f)) return null;
  try { const parsed = JSON.parse(strip(readFileSync(f,'utf8'))); if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw Error(); return parsed; }
  catch { console.log('FAIL private Worker configuration is unreadable or malformed: '+f); process.exit(1); }
};
const sameDirectory = (configured, candidate) => {
  if (typeof configured !== 'string' || !configured) return false;
  try { return realpathSync(resolve(configured)) === realpathSync(resolve(candidate)); } catch { return false; }
};
// Both sides must be explicitly identified; absence is not evidence of isolation.
const identifier = (v) => typeof v === 'string' && v.length > 0 && v === v.trim() && !/\s|REPLACE/i.test(v) && v !== '00000000-0000-0000-0000-000000000000';
const distinct = (a, b) => identifier(a) && identifier(b) && a !== b;
const bindingId = (rows, binding, key) => Array.isArray(rows) && rows.length === 1 && rows[0]?.binding === binding ? rows[0][key] : undefined;
const env = (f) => existsSync(f) ? Object.fromEntries(readFileSync(f, 'utf8').split(/\r?\n/).filter((l) => /^\w+=/.test(l)).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1).trim()])) : {};
let bad = 0; const check = (ok, m) => { console.log(`${ok ? 'PASS' : 'FAIL'} ${m}`); if (!ok) bad++; };
const dist = process.argv[2] ?? 'dist';
// check:release runs this preflight and then check-media; both must inspect the same artifact.
check(process.env.DIST === undefined || sameDirectory(process.env.DIST, dist), 'media check DIST matches the reviewed build directory');
const prod = cfg('wrangler.production.jsonc'), stage = cfg('wrangler.staging.jsonc');
check(!!prod && !!stage, 'production and staging Worker configs exist locally (gitignored)');
if (prod && stage) {
  const v = prod.vars ?? {}, sv = stage.vars ?? {};
  check(!/REPLACE/i.test(JSON.stringify(prod)), 'production config has no REPLACE_ placeholders');
  check(prod.name === 'cakeopedia' && stage.name === 'cakeopedia-staging', 'production and staging Worker names match the reviewed environments');
  check(prod.main === 'worker/index.ts' || prod.main === './worker/index.ts', 'production Worker uses the reviewed entry point');
  check(sameDirectory(prod.assets?.directory, dist), 'production assets directory is the same existing artifact checked by this preflight');
  check(v.SITE_ORIGIN === 'https://cakeopedia.com', 'SITE_ORIGIN is https://cakeopedia.com');
  check(sv.SITE_ORIGIN === 'https://cakeopedia-staging.mazharkhan-it.workers.dev', 'staging SITE_ORIGIN matches the protected staging environment');
  check(distinct(v.ACCESS_AUD, sv.ACCESS_AUD), 'production and staging ACCESS_AUD are set and distinct');
  check(v.ACCESS_ISSUER === sv.ACCESS_ISSUER && /^https:\/\/[\w-]+\.cloudflareaccess\.com$/.test(v.ACCESS_ISSUER ?? ''), 'ACCESS_ISSUER is the Access team domain');
  check((v.OPERATORS ?? '').split(',').filter(Boolean).length >= 1, 'operators configured');
  check(distinct(bindingId(prod.d1_databases, 'DB', 'database_id'), bindingId(stage.d1_databases, 'DB', 'database_id')), 'production and staging each have one DB binding with distinct D1 identifiers');
  // Staging may hold more R2 bindings (the owner gallery bucket) but no staging bucket may be a production bucket, whatever its binding name.
  const names = (rows) => (Array.isArray(rows) ? rows : []).map((r) => r?.bucket_name);
  const only = (rows, b) => { const m = (Array.isArray(rows) ? rows : []).filter((r) => r?.binding === b); return m.length === 1 ? m[0].bucket_name : undefined; };
  check(distinct(only(prod.r2_buckets, 'UPLOADS'), only(stage.r2_buckets, 'UPLOADS')) && !names(stage.r2_buckets).some((n) => names(prod.r2_buckets).includes(n)), 'production and staging each have one UPLOADS binding with distinct R2 buckets');
  check(distinct(only(prod.r2_buckets, 'GALLERY'), only(prod.r2_buckets, 'UPLOADS')), 'production has one GALLERY binding on its own R2 bucket, apart from the private UPLOADS bucket');
  check(prod.workers_dev === false, 'workers.dev is off for production (only the custom domain serves it)');
  check(prod.preview_urls === false, 'alternate preview URLs are explicitly disabled');
  // wrangler deploy attaches configured routes at once, and the production build is indexable: a "closed" deploy would publish the site.
  check(!('routes' in prod) && !('route' in prod), 'no route in the config: a closed deploy must not attach the public domain (separate authorised step)');
  check(prod.d1_databases?.[0]?.binding === 'DB' && !!only(prod.r2_buckets, 'UPLOADS'), 'production D1 and R2 binding names match the Worker');
  const requiredRoutes = ['/api/*', '/admin/api/*', '/health', '/media/video/*', '/atelier/video/*'];
  const routes = prod.assets?.run_worker_first;
  check(Array.isArray(routes) && routes.length === requiredRoutes.length && requiredRoutes.every(p => routes.includes(p)), 'all required Worker routes are configured, without shadowing exclusions or unreviewed routes');
  check(['TURNSTILE_SECRET', 'RATE_SECRET', 'RESEND_API_KEY', 'CATALOGUE_REBUILD_HOOK'].every(k => !Object.hasOwn(v, k)), 'secrets are not plain variables');
  check(v.LIVE_ENABLED === '0' && v.NOTIFICATIONS_ENABLED === '0', 'first deploy is CLOSED: LIVE_ENABLED=0 and NOTIFICATIONS_ENABLED=0 (flip only on release authorisation)');
  check(v.ADMIN_ENABLED === '1', 'closed production administration remains enabled');
  check(v.RATE_CLEANUP_ENABLED === '1' && v.UPLOAD_CLEANUP_ENABLED === '1' && !('RETENTION_DAYS' in v), 'cleanup switches on, retention unset');
  check(prod.assets?.binding === 'ASSETS' && Array.isArray(prod.assets?.run_worker_first) && ['/media/video/*', '/atelier/video/*'].every(p => prod.assets.run_worker_first.includes(p)), 'legacy and Atelier video byte-range routes configured');
  check(!JSON.stringify(prod).match(/re_[A-Za-z0-9]{20,}|0x4AAAAAA\w{20,}secret/i), 'no API keys or Turnstile secrets in the config');
}
const pe = env('.env.production'), se = env('.env.staging');
check(pe.PUBLIC_SITE_ENV === 'production', '.env.production sets PUBLIC_SITE_ENV=production');
check(distinct(pe.PUBLIC_TURNSTILE_SITE_KEY, se.PUBLIC_TURNSTILE_SITE_KEY) && !/^[123]x/.test(pe.PUBLIC_TURNSTILE_SITE_KEY), 'production Turnstile site key is non-test and distinct from configured staging key');
check(pe.PUBLIC_ENQUIRY_FORM !== 'on', 'enquiry form is OFF in the production env (turn on only at launch)');
const read = (path) => {
  try { return readFileSync(path, 'utf8'); } catch { return ''; }
};
check(existsSync(dist), 'production build directory exists (required)');
const h = read(dist + '/_headers');
const home = read(dist + '/index.html');
const robots = read(dist + '/robots.txt');
const sitemap = read(dist + '/sitemap.xml');
const enquiry = read(dist + '/enquiry/index.html');
const privacy = read(dist + '/privacy/index.html');
const rootHeaders = h.split('/admin/*')[0] ?? '';
check(/Strict-Transport-Security: max-age=[1-9]\d*/.test(rootHeaders) && !/X-Robots-Tag:.*noindex/i.test(rootHeaders), 'dist is a production build: HSTS present, site not noindex');
check(/User-agent: \*\r?\nAllow: \/\r?\nDisallow: \/api\/\r?\nDisallow: \/admin\//.test(robots) && /^Sitemap: https:\/\/cakeopedia\.com\/sitemap\.xml\r?$/m.test(robots), 'production robots policy and sitemap declaration');
check(/<loc>https:\/\/cakeopedia\.com\/<\/loc>/.test(sitemap), 'production sitemap contains the canonical home URL');
check(!!home && !/noindex/i.test(home) && /rel="canonical" href="https:\/\/cakeopedia\.com\/"/.test(home), 'home page is indexable with the production canonical');
check(enquiry.includes('Online enquiries are opening soon') && !/<form\b|<input\b[^>]*\s+type\s*=\s*(?:"file"|'file'|file(?=[\s/>]))/i.test(enquiry), 'built enquiry page is closed: no form or file input');
check(enquiry.includes('your date, serving size, flavour and theme, up to three optional inspiration pictures and additional comments') && !enquiry.includes('your style, occasion, date and ideas'), 'built enquiry page describes the current owner-approved fields');
// No release with a draft notice: flip privacyApproved only after owner and qualified-review approval.
check(!!privacy && !/noindex/i.test(privacy) && !/draft for owner review/i.test(privacy), 'privacy notice is approved: not a draft and indexable');
console.log(bad ? `\n${bad} preflight check(s) FAILED` : '\nPreflight passed (config only: no remote state was read or changed)');
process.exit(bad ? 1 : 0);
