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
    !/^PUBLIC_/i.test(key) && !/^(?:CATALOGUE_URL|GALLERY_URL|SKIP_IMAGE_CHECK|REVIEW_ALLOW_MISSING_LEGACY)$/i.test(key)));
}


// A mirror operation may delete destination files; reject equal or nested roots in either direction.
export function assertDisjointMirror(source, destination, paths) {
  const within = (parent, child) => {
    const rel = paths.relative(parent, child);
    return rel === '' || (!paths.isAbsolute(rel) && rel !== '..' && !rel.startsWith('..' + paths.sep));
  };
  if (!paths.isAbsolute(source) || !paths.isAbsolute(destination) || within(source, destination) || within(destination, source)) {
    throw new Error('Verification mirror roots must be absolute and disjoint');
  }
}

export function assertStagingVerification(staging, args) {
  if (staging === '1' && args.length && args.join(' ') !== 'npm run verify') {
    throw new Error('A staging candidate requires full verification; omit the custom command');
  }
}

// The final staging artifact, not merely the preceding preview, must pass closed-output and strict media checks.
export function closedStagingChecks(run, env) {
  const stagingEnv = { ...cleanBuildEnvironment(env), PUBLIC_SITE_ENV: 'staging', PUBLIC_ENQUIRY_FORM: 'off', DIST: 'dist' };
  for (const command of ['npx astro build --mode staging', 'node --test tests/build.test.mjs', 'npm run check:media']) {
    run(command, stagingEnv);
  }
}
