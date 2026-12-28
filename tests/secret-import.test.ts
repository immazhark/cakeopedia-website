import assert from 'node:assert/strict';
import { test } from 'node:test';
import { activeVersions, probeResendKey, probeSecret, secretNames, siteKeyOf, validatePair, withSiteKey } from '../scripts/secret-import-lib.ts';

const site = '0xSYNTHETICsitekey00001', secret = '0xSYNTHETICsecretkey0000000000001';
const reply = (codes: unknown) => (async () => Response.json({ success: false, 'error-codes': codes })) as unknown as typeof fetch;

test('pair: accepts a real-looking pair, refuses test keys, swapped keys and the staging key, and never repeats a key', () => {
  assert.doesNotThrow(() => validatePair(site, secret, '0xSTAGINGsitekey0000001'));
  for (const [a, b, c] of [['1x00000000000000000000AA', secret, ''], [site, '1x0000000000000000000000000000000AA', ''], [secret, site, ''], [secret, secret, ''], [site, secret, site], ['', '', '']] as const)
    assert.throws(() => validatePair(a, b, c), (e: Error) => !e.message.includes('SYNTHETIC') && /Nothing was changed/.test(e.message));
});
test('probe: only a secret Cloudflare recognises passes; an odd or failed reply stops', async () => {
  await probeSecret(secret, reply(['invalid-input-response']));
  for (const codes of [['invalid-input-secret'], ['invalid-input-secret', 'invalid-input-response'], ['internal-error'], [], undefined]) await assert.rejects(probeSecret(secret, reply(codes)), (e: Error) => !e.message.includes('SYNTHETIC'));
  await assert.rejects(probeSecret(secret, (async () => { throw new Error(secret); }) as unknown as typeof fetch), (e: Error) => !e.message.includes('SYNTHETIC'));
});
test('.env.production: only the site key line changes', () => {
  const env = 'PUBLIC_TURNSTILE_SITE_KEY=old\r\nPUBLIC_SITE_ENV=production\r\n';
  assert.equal(siteKeyOf(env), 'old');
  assert.equal(siteKeyOf(withSiteKey(env, site)), site);
  assert.ok(withSiteKey(env, site).includes('PUBLIC_SITE_ENV=production'));
  assert.equal(siteKeyOf(withSiteKey('PUBLIC_SITE_ENV=production\n', site)), site);
});
test('active version: read from wrangler JSON, and an empty answer stops', () => {
  assert.equal(activeVersions('note\n{"versions":[{"version_id":"a","percentage":100}]}'), 'a (100%)');
  assert.throws(() => activeVersions('{"versions":[]}'));
});
test('Resend key: only a recognised send-only key passes, checked without the sending endpoint', async () => {
  const key = 're_SYNTHETIC_000000000000', urls: string[] = [];
  const says = (status: number, body: unknown) => (async (u: string) => { urls.push(u); return Response.json(body, { status }); }) as unknown as typeof fetch;
  await probeResendKey(key, says(401, { name: 'restricted_api_key', message: 'This API key is restricted to only send emails.' }));
  for (const [status, body] of [[200, { data: [] }], [400, { name: 'validation_error', message: 'API key is invalid' }], [403, { name: 'restricted_api_key', message: 'API key is not active' }], [500, {}]] as const)
    await assert.rejects(probeResendKey(key, says(status, body)), (e: Error) => !e.message.includes('SYNTHETIC') && /Nothing was changed/.test(e.message));
  await assert.rejects(probeResendKey('0xnot-resend', says(401, {})));
  assert.ok(urls.length === 5 && urls.every((u) => u === 'https://api.resend.com/domains'));
});
test('secret list: names only', () => assert.deepEqual(secretNames('note\n[{"name":"B","type":"secret_text"},{"name":"A","type":"secret_text"}]'), ['A', 'B']));
