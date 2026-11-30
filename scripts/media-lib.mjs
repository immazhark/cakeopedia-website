// Shared by check-media.mjs and check-media-origin.mjs: finds legacy, Atelier and brand media referenced by the build.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export const TYPES = { avif: 'image/avif', webp: 'image/webp', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', mp4: 'video/mp4' };
const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)]));
export const htmlFiles = (dist) => walk(dist).filter((f) => f.endsWith('.html'));
// Media URLs in HTML attributes, inline JSON and CSS backgrounds.
export function mediaRefs(html) {
  return [...html.matchAll(/(?:https?:\/\/[A-Za-z0-9.:-]+)?(\/(?:media|atelier|brand)\/[A-Za-z0-9._\/-]+\.(?:avif|webp|mp4|jpe?g|png))/g)].map((m) => m[1]);
}
export const allRefs = (dist) => new Set(walk(dist).filter((f) => /\.(?:html|css)$/.test(f)).flatMap((f) => mediaRefs(readFileSync(f, 'utf8'))));

// Same exact partial-content contract as the direct origin check, for Access-authenticated browser probes.
export function browserMediaProblems(rows) {
  const bad = [];
  for (const r of rows) {
    const want = TYPES[r.u.split('.').pop()];
    if (r.s !== 200) bad.push(`${r.u}: HTTP ${r.s}`);
    else if (r.t !== want) bad.push(`${r.u}: content-type ${r.t || 'none'}, expected ${want}`);
    else if (r.l !== null && Number(r.l) === 0) bad.push(`${r.u}: empty body`);
    else if (want === 'video/mp4') {
      const total = Number(/^bytes 0-1\/([1-9]\d*)$/.exec(r.cr ?? '')?.[1]);
      if (!(r.rs === 206 && Number.isSafeInteger(total) && total >= 2 &&
        (r.l === null || Number(r.l) === total) && r.rr === 'bytes' &&
        r.rl === '2' && r.rt === want && r.rb === 2)) {
        bad.push(`${r.u}: invalid video byte-range response (HTTP ${r.rs ?? 0})`);
      }
    }
  }
  return bad;
}
