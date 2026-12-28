// Imports the PRODUCTION Turnstile pair from Bitwarden without a deployment. RUN IT YOURSELF, in a normal terminal, from the repository folder:
//   node scripts/turnstile-import.ts            asks for the site key, then the secret key at a HIDDEN prompt
//   node scripts/turnstile-import.ts --check    checks the pair only; changes nothing
// The site key is public and goes to the gitignored .env.production. The secret goes only to Cloudflare, over stdin: never a file, argument, variable or log.
// Storing it adds a Worker version that serves nothing (secret-store.ts).
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { ask } from './prompt.ts';
import { probeSecret, siteKeyOf, validatePair, withSiteKey } from './secret-import-lib.ts';
import { requireConfig, storeUndeployed } from './secret-store.ts';

const ENV = '.env.production';

try {
  requireConfig();
  if (!existsSync(ENV)) throw new Error(`Run this from the repository folder that holds ${ENV}.`);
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
    storeUndeployed('TURNSTILE_SECRET', secret);
    if (!same) { writeFileSync(ENV, withSiteKey(env, siteKey)); console.log(`OK   ${ENV} updated with the site key.`); }
  }
  console.log('Clear your clipboard now.');
} catch (e) { console.error('STOPPED: ' + (e instanceof Error ? e.message : 'unknown error')); process.exitCode = 1; }
