// Imports the PRODUCTION Turnstile pair from Bitwarden without a deployment. RUN IT YOURSELF, in a normal terminal, from the repository folder:
//   node scripts/turnstile-import.ts            asks for the site key, then the secret key at a HIDDEN prompt
//   node scripts/turnstile-import.ts --check    checks the pair only; changes nothing
// The site key is public and goes to the gitignored .env.production. The secret goes only to Cloudflare, over stdin: never a file, argument, variable or log.
// `versions secret put` adds a Worker version that serves nothing. Never use plain `secret put` here: it deploys at once.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { ask } from './prompt.ts';
import { activeVersions, probeSecret, siteKeyOf, validatePair, withSiteKey } from './turnstile-import-lib.ts';

const CONFIG = 'wrangler.production.jsonc', ENV = '.env.production';
const wrangler = (args: string[], input?: string) => {
  const r = spawnSync(process.execPath, ['node_modules/wrangler/bin/wrangler.js', ...args, '--config', CONFIG], { encoding: 'utf8', input, timeout: 120_000 });
  if (r.status !== 0) throw new Error(`wrangler ${args.slice(0, 3).join(' ')} failed (exit ${r.status}). Its output is not shown, in case it repeats the input.`);
  return r.stdout;
};
const active = () => activeVersions(wrangler(['deployments', 'status', '--json']));

try {
  if (!existsSync(CONFIG) || !existsSync(ENV)) throw new Error(`Run this from the repository folder that holds ${CONFIG} and ${ENV}.`);
  const env = readFileSync(ENV, 'utf8'), staging = existsSync('.env.staging') ? siteKeyOf(readFileSync('.env.staging', 'utf8')) : '';
  const siteKey = await ask('Production site key (Bitwarden username): ', false);
  const secret = (await ask('Production secret key (Bitwarden password, hidden): ', true)).trim();
  validatePair(siteKey, secret, staging);
  await probeSecret(secret);
  console.log('OK   Cloudflare recognises the secret key.');
  const same = siteKeyOf(env) === siteKey;
  console.log(same ? `OK   ${ENV} already holds this site key.` : `NOTE ${ENV} holds a different site key.`);
  if (process.argv.includes('--check')) console.log('Check only: nothing was changed.');
  else {
    const before = active();
    wrangler(['versions', 'secret', 'put', 'TURNSTILE_SECRET', '--message', 'Production Turnstile secret; not deployed'], secret);
    if (active() !== before) throw new Error('The active production version changed. Stop and report this.');
    console.log(`OK   TURNSTILE_SECRET stored in a new, undeployed version. Production still runs ${before}.`);
    if (!same) { writeFileSync(ENV, withSiteKey(env, siteKey)); console.log(`OK   ${ENV} updated with the site key.`); }
  }
  console.log('Clear your clipboard now.');
} catch (e) { console.error('STOPPED: ' + (e instanceof Error ? e.message : 'unknown error')); process.exitCode = 1; }
