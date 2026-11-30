// Verifies media availability on a running origin (local static server, staging or production): HEAD every
// legacy, Atelier and brand media URL the built HTML/CSS references; each must answer 200 with the right content-type and a non-zero length.
// MP4 clips additionally must serve an exact two-byte GET range; a HEAD alone cannot establish Safari playback support.
// Usage: BASE=http://127.0.0.1:4322 node scripts/check-media-origin.mjs   (reads references from ./dist, or DIST=<dir>)
// A redirect (for example to a login page) is a failure, not followed. For a site behind Cloudflare Access, set
// CF_ACCESS_CLIENT_ID and CF_ACCESS_CLIENT_SECRET together (staging only) so requests can pass.
import { pathToFileURL } from 'node:url';
import { allRefs, TYPES } from './media-lib.mjs';
import { mediaAuditTarget, mediaAuditHeaders } from './media-audit-target.mjs';

export async function checkOrigin(base, urls, headers = {}) {
  let requestHeaders;
  try { requestHeaders = Object.fromEntries(new Headers(headers)); } catch { throw Error('Invalid media audit headers'); }
  const target = mediaAuditTarget(base, urls, Object.keys(requestHeaders).length > 0);
  const failures = [];
  const queue = [...target.paths];
  await Promise.all(Array.from({ length: 8 }, async () => {
    for (let u; (u = queue.shift()); ) {
      try {
        const r = await fetch(new URL(u, target.origin), { method: 'HEAD', redirect: 'manual', headers: requestHeaders, signal: AbortSignal.timeout(15000) });
        const want = TYPES[u.split('.').pop()];
        const type = (r.headers.get('content-type') ?? '').split(';')[0].trim();
        const len = r.headers.get('content-length');
        if (r.status !== 200) failures.push(`${u}: HTTP ${r.status}${r.status >= 300 && r.status < 400 ? ' redirect (login page or wrong path?)' : ''}`);
        else if (type !== want) failures.push(`${u}: content-type ${type || 'none'}, expected ${want}`);
        else if (len !== null && Number(len) === 0) failures.push(`${u}: empty body`);
        else if (want === 'video/mp4') {
          const probe = await fetch(new URL(u, target.origin), { method: 'GET', redirect: 'manual', headers: { ...requestHeaders, Range: 'bytes=0-1', 'Accept-Encoding': 'identity' }, signal: AbortSignal.timeout(15000) });
          const contentRange = /^bytes 0-1\/([1-9]\d*)$/.exec(probe.headers.get('content-range') ?? '');
          const total = Number(contentRange?.[1]);
          const correct = probe.status === 206 && Number.isSafeInteger(total) && total >= 2 &&
            (len === null || Number(len) === total) && probe.headers.get('accept-ranges') === 'bytes' &&
            probe.headers.get('content-length') === '2' && (probe.headers.get('content-type') ?? '').split(';')[0].trim() === want;
          if (!correct) {
            await probe.body?.cancel().catch(() => undefined);
            failures.push(`${u}: invalid video byte-range response (HTTP ${probe.status})`);
          } else if ((await probe.arrayBuffer()).byteLength !== 2) failures.push(`${u}: video range body is not two bytes`);
        }
      } catch (e) { failures.push(`${u}: ${e.cause?.code ?? e.message}`); }
    }
  }));
  return failures;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const base = process.env.BASE;
  if (!base) { console.error('Set BASE, for example BASE=http://127.0.0.1:4322'); process.exit(2); }
  const headers = mediaAuditHeaders(process.env);
  const urls = [...allRefs(process.env.DIST ?? 'dist')];
  if (!urls.length) { console.error('No media references found in the built pages'); process.exit(2); }
  const failures = await checkOrigin(base, urls, headers);
  console.log(`${urls.length} media URLs checked on ${new URL(base).origin}`);
  if (failures.length) { console.error('MEDIA PROBLEMS:\n' + failures.join('\n')); process.exit(1); }
}
