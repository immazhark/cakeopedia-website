// Media verification is read-only; credentials must never leave the approved staging origin.
const STAGING = 'https://cakeopedia-staging.mazharkhan-it.workers.dev';
const PRODUCTION = 'https://cakeopedia.com';
const MEDIA_PATH = /^\/(?:media|atelier|brand)\/(?:[A-Za-z0-9._-]+\/)*[A-Za-z0-9._-]+\.(?:avif|webp|mp4|jpe?g|png)$/;

export function mediaAuditTarget(base, urls, credentialed = false) {
  let url;
  try { url = new URL(base); } catch { throw Error('Invalid media audit origin'); }
  if (url.username || url.password || url.pathname !== '/' || url.search || url.hash) throw Error('Invalid media audit origin');
  const local = ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname) && ['http:', 'https:'].includes(url.protocol);
  if (!local && ![STAGING, PRODUCTION].includes(url.origin)) throw Error('Unapproved media audit origin');
  if (credentialed && url.origin !== STAGING) throw Error('Media audit credentials are allowed only on approved staging');
  const paths = [...urls];
  if (!paths.length) throw Error('No media references found');
  for (const path of paths) {
    if (typeof path !== 'string' || !MEDIA_PATH.test(path) || path.split('/').some(p => p === '.' || p === '..')) throw Error('Unsafe media path');
  }
  return { origin: url.origin, paths };
}

export function mediaAuditHeaders(env) {
  const id = env.CF_ACCESS_CLIENT_ID, secret = env.CF_ACCESS_CLIENT_SECRET;
  if (id === undefined && secret === undefined) return {};
  if (!id?.trim() || !secret?.trim()) throw Error('Both Access service-token fields are required');
  return { 'CF-Access-Client-Id': id, 'CF-Access-Client-Secret': secret };
}
