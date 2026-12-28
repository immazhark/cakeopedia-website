// Imports the PRODUCTION Resend key from Bitwarden without a deployment and without sending an email. RUN IT YOURSELF, in a normal terminal, from the repository folder:
//   node scripts/resend-import.ts            hidden prompt, then stores RESEND_API_KEY in an undeployed Worker version (secret-store.ts)
//   node scripts/resend-import.ts --check    checks the key only; changes nothing
// Notifications stay off: NOTIFICATIONS_ENABLED is a separate switch.
import { ask } from './prompt.ts';
import { requireConfig, storeUndeployed } from './secret-store.ts';
import { probeResendKey } from './secret-import-lib.ts';

try {
  requireConfig();
  const key = (await ask('Production Resend API key (Bitwarden password, hidden): ', true)).trim();
  await probeResendKey(key);
  console.log('OK   Resend recognises the key, and it can only send email.');
  if (process.argv.includes('--check')) console.log('Check only: nothing was changed.');
  else storeUndeployed('RESEND_API_KEY', key);
  console.log('Clear your clipboard now.');
} catch (e) { console.error('STOPPED: ' + (e instanceof Error ? e.message : 'unknown error')); process.exitCode = 1; }
