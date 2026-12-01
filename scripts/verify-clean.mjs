// Runs checks/build in a mirror OUTSIDE OneDrive. Why: inside OneDrive, node_modules files are cloud reparse points and
// Vite/Astro fail to resolve them ("Tsconfig not found astro/tsconfigs/strictest"). The original folder is only read, never changed.
// Usage: node scripts/verify-clean.mjs [command ...]   (default: the same sequence as `npm run verify`, with no .env files)
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, realpathSync, rmSync } from 'node:fs';
import path, { join, resolve, dirname, basename } from 'node:path';
import { mirrorArgs, isLocalConfig, cleanBuildEnvironment, assertDisjointMirror, assertStagingVerification, closedStagingChecks } from './verify-clean-policy.mjs';

const args = process.argv.slice(2);
assertStagingVerification(process.env.STAGING_BUILD, args);
const source = resolve(process.cwd());
const requested = resolve(process.env.LOCALAPPDATA ?? process.env.TMPDIR ?? '/tmp', 'cakeopedia-build');
// Validate paths before mkdir, stale-config cleanup, or Robocopy /MIR.
assertDisjointMirror(source, requested, path);
const src = realpathSync(source);
const dest = join(realpathSync(dirname(requested)), basename(requested));
assertDisjointMirror(src, dest, path);
if (existsSync(dest) && path.relative(dest, realpathSync(dest)) !== '') {
  throw new Error('Verification mirror destination must not redirect to another directory');
}
const cleanEnv = cleanBuildEnvironment(process.env);
const run = (cmd, cwd, shell = true, env = cleanEnv) => { const r = spawnSync(cmd, { cwd, stdio: 'inherit', shell, env }); if (r.status !== 0) { console.error(`failed: ${cmd}`); process.exit(r.status ?? 1); } };
mkdirSync(dest, { recursive: true });
for (const f of readdirSync(dest)) if (isLocalConfig(f)) rmSync(join(dest, f), { force: true }); // stale mirror configs must not leak into verification
// Mirror source (robocopy /MIR deletes only inside dest); node_modules, git history and build output stay out.
const rc = spawnSync('robocopy', mirrorArgs(src, dest), { stdio: 'inherit' });
if ((rc.status ?? 16) >= 8) { console.error('mirror failed'); process.exit(1); }
const lock = join(src, 'package-lock.json'), stamp = join(dest, 'node_modules', '.lock-stamp');
if (!existsSync(stamp) || readFileSync(stamp, 'utf8') !== readFileSync(lock, 'utf8')) { run('npm ci', dest); copyFileSync(lock, stamp); }
// Hermetic by design: gitignored .env files are never mirrored, so the default build is a closed, non-indexable preview and every
// built-output test starts closed. Generate media in the source checkout first; only approved derivatives are mirrored.
// The separate explicit staging-build step below may copy its operator config after verification.
const cmds = args.length ? [args.join(' ')] : ['npm run verify'];
for (const c of cmds) run(c, dest);
// Deployable staging build, only after everything above passed: STAGING_BUILD=1 copies the gitignored staging env and Worker config into the mirror.
if (process.env.STAGING_BUILD === '1') {
  for (const f of ['.env.staging', 'wrangler.staging.jsonc']) if (existsSync(join(src, f))) copyFileSync(join(src, f), join(dest, f)); else { console.error(`missing ${f}`); process.exit(1); }
  closedStagingChecks((command, env) => run(command, dest, true, env), cleanEnv);
  console.log('Closed staging artifact passed output and strict media checks. Deployment requires existing authorization and revision/version reconciliation.');
}
console.log(`ok (mirror: ${dest})`);
