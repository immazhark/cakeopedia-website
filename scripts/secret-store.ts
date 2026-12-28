// Stores one production Worker secret in a new version that serves nothing (`versions secret put`), then proves production did not change and no secret was lost.
// The value goes over stdin only. Never use plain `secret put` here: it deploys at once.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { activeVersions, secretNames } from './secret-import-lib.ts';

export const CONFIG = 'wrangler.production.jsonc';
const wrangler = (args: string[], input?: string) => {
  const r = spawnSync(process.execPath, ['node_modules/wrangler/bin/wrangler.js', ...args, '--config', CONFIG], { encoding: 'utf8', input, timeout: 120_000 });
  if (r.status !== 0) throw new Error(`wrangler ${args.slice(0, 3).join(' ')} failed (exit ${r.status}). Its output is not shown, in case it repeats the input.`);
  return r.stdout;
};
const active = () => activeVersions(wrangler(['deployments', 'status', '--json']));
const names = () => secretNames(wrangler(['secret', 'list', '--format', 'json']));
export const requireConfig = () => { if (!existsSync(CONFIG)) throw new Error(`Run this from the repository folder that holds ${CONFIG}.`); };

export function storeUndeployed(name: string, value: string): void {
  const before = active(), had = names();
  wrangler(['versions', 'secret', 'put', name, '--message', `Production ${name}; not deployed`], value);
  if (active() !== before) throw new Error('The active production version changed. Stop and report this.');
  const now = names(), missing = [...had, name].filter((n) => !now.includes(n));
  if (missing.length) throw new Error(`The new version is missing: ${missing.join(', ')}. Stop and report this.`);
  console.log(`OK   ${name} stored in a new, undeployed version. Production still runs ${before}.`);
  console.log(`OK   Secrets in the newest version: ${now.join(', ')}.`);
}
