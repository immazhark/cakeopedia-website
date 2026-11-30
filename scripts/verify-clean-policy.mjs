// Keep private operator data out of the disposable Windows verification mirror.
const DIRECTORIES = ['node_modules', '.git', 'dist', 'browser-check-out', '.wrangler', '.astro',
  'private', 'private-data', 'raw-assets', 'originals', 'backups', 'exports', 'cakeopedia-smoke-profile',
  'staging-smoke-out', 'review-evidence', 'performance-evidence'];
const FILES = ['*.tmp', '.env', '.env.*', '.dev.vars', '.dev.vars.*', 'wrangler.staging.jsonc',
  'wrangler.production.jsonc', '*.pem', '*.key', '*.p12', '*.pfx', '*.sqlite', '*.sqlite3',
  '*.db', '*.db-journal', '*.db-shm', '*.db-wal', '*.sql.gz', '*.ckbak'];
export function mirrorArgs(source, destination) {
  return [source, destination, '/MIR', '/XJ', '/XD', ...DIRECTORIES, '/XF', ...FILES,
    '/NFL', '/NDL', '/NJH', '/NJS', '/NP'];
}
export function isLocalConfig(name) {
  return /^(?:\.env(?:\..*)?|\.dev\.vars(?:\..*)?|wrangler\.(?:staging|production)\.jsonc)$/i.test(name);
}
export function cleanBuildEnvironment(env) {
  return Object.fromEntries(Object.entries(env).filter(([key]) =>
    !/^PUBLIC_/i.test(key) && !/^(?:CATALOGUE_URL|SKIP_IMAGE_CHECK|REVIEW_ALLOW_MISSING_LEGACY)$/i.test(key)));
}
