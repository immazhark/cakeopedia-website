const STAGING = 'https://cakeopedia-staging.mazharkhan-it.workers.dev';
const PRODUCTION = 'https://cakeopedia.com';
export const OWNER_MAILBOX = 'cakeopedia.austin@gmail.com';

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
  if (mode === 'open' && env.CONFIRM_NOTIFICATIONS_OFF !== '1') throw Error('Verify notifications are off before open-mode testing');
  if (publish && mail) throw Error('Run publication and mail checks separately');
  if (mail && (env.CONFIRM_STAGING_MAIL !== '1' || (env.OWNER_MAILBOX !== undefined && env.OWNER_MAILBOX !== OWNER_MAILBOX))) throw Error('Mail requires separate authorization and the approved owner mailbox');
  return { base:url.origin, mode, staging, publish, mail };
}

export function assertSmokeHealth(options, health) {
  if (health?.adminEnabled !== true || health?.intakeEnabled !== (options.mode === 'open')) throw Error('Remote capabilities do not match requested smoke mode');
}

export function assertSmokeMailStatus(response, enabled) {
  if (response?.status !== 200 || response.body?.mailEnabled !== enabled) throw Error('Remote mail capability does not match smoke mode');
}

export function assertSmokeMailDraft(response) {
  const draft = response?.body;
  if (response?.status !== 200 || draft?.to !== OWNER_MAILBOX || typeof draft.subject !== 'string' || !draft.subject.trim() || typeof draft.body !== 'string' || !draft.body.trim()) throw Error('Mail draft is not a valid owner-only test message');
}
