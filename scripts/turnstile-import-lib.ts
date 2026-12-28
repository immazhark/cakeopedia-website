// Pure helpers for turnstile-import.ts. Errors never contain a key.
const NAME = 'PUBLIC_TURNSTILE_SITE_KEY';
export const siteKeyOf = (env: string) => env.match(new RegExp(`^${NAME}=(.*)$`, 'm'))?.[1]?.trim() ?? '';
export const withSiteKey = (env: string, key: string) => siteKeyOf(env) ? env.replace(new RegExp(`^${NAME}=.*$`, 'm'), () => `${NAME}=${key}`) : `${NAME}=${key}\n${env}`;

export function validatePair(siteKey: string, secret: string, stagingSiteKey: string): void {
  // real keys start 0x; Cloudflare's published test keys start 1x, 2x or 3x
  if (!/^0x[A-Za-z0-9_-]{15,60}$/.test(siteKey)) throw new Error('The site key is not a real Turnstile site key. Nothing was changed.');
  if (!/^0x[A-Za-z0-9_-]{25,100}$/.test(secret)) throw new Error('The secret key is not a real Turnstile secret key. Nothing was changed.');
  if (siteKey === secret || secret.length <= siteKey.length) throw new Error('The two keys look swapped or identical. Nothing was changed.');
  if (siteKey === stagingSiteKey) throw new Error('That is the staging site key. Nothing was changed.');
}

/** Asks Cloudflare to check a made-up token: a known secret complains about the token, an unknown one about the secret. */
export async function probeSecret(secret: string, transport: typeof fetch = fetch): Promise<void> {
  let codes: unknown;
  try {
    const r = await transport('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body: new URLSearchParams({ secret, response: 'not-a-real-token' }), signal: AbortSignal.timeout(15_000) });
    codes = ((await r.json()) as Record<string, unknown>)['error-codes'];
  } catch { throw new Error('Cloudflare could not be reached to check the secret. Nothing was changed.'); }
  if (!Array.isArray(codes) || codes.includes('invalid-input-secret') || !codes.includes('invalid-input-response')) throw new Error('Cloudflare did not accept that secret key. Nothing was changed.');
}

/** The versions serving production, from `wrangler deployments status --json`. */
export function activeVersions(json: string): string {
  const versions = (JSON.parse(json.slice(json.indexOf('{'))) as { versions?: { version_id: string; percentage: number }[] }).versions;
  if (!versions?.length) throw new Error('The active production version could not be read. Nothing was changed.');
  return versions.map((v) => `${v.version_id} (${v.percentage}%)`).sort().join(', ');
}
