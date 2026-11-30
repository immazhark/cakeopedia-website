const STAGING = 'https://cakeopedia-staging.mazharkhan-it.workers.dev';
const PRODUCTION = 'https://cakeopedia.com';

// Resolve the operator's target before launching a browser or sending any request.
export function smokeOptions(env) {
  const url = new URL(env.BASE ?? STAGING);
  if (![STAGING, PRODUCTION].includes(url.origin) || url.pathname !== '/' || url.username || url.password || url.search || url.hash) throw Error('Unsupported smoke-test origin');
  const mode = env.MODE ?? 'closed';
  if (!['closed','open'].includes(mode)) throw Error('MODE must be closed or open');
  const staging = url.origin === STAGING;
  const publish = env.PUBLISH === '1', mail = env.MAIL === '1';
  if (!staging && (env.MODE !== 'closed' || publish || mail)) throw Error('Production permits explicit closed-mode checks only');
  if ((mode === 'open' || publish || mail) && (!staging || env.CONFIRM_STAGING_WRITES !== '1')) throw Error('Positive staging writes require explicit authorization');
  if (mode === 'open' && (publish || mail)) throw Error('Run publish or mail checks separately in closed mode');
  return { base:url.origin, mode, staging, publish, mail };
}

export function assertSmokeHealth(options, health) {
  if (health?.adminEnabled !== true || health?.intakeEnabled !== (options.mode === 'open')) throw Error('Remote capabilities do not match requested smoke mode');
}
