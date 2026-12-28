// Deployed-media check through an already Access-authenticated browser profile (no service token). HEADs every /media/ URL the built
// pages reference from inside the page, so the Access cookie applies. Video must satisfy the same exact two-byte range contract as the direct origin check.
// The browser cache is bypassed: a copy cached from an older version once failed the range check while the deployed Worker was correct.
// Usage: BASE=https://staging-host DIST=dist node scripts/check-media-browser.mjs     (log in to Access in the window if asked)
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import { allRefs, browserMediaProblems } from './media-lib.mjs';
import { mediaAuditTarget } from './media-audit-target.mjs';

const base = process.env.BASE; if (!base) { console.error('Set BASE'); process.exit(2); }
const target = mediaAuditTarget(base, allRefs(process.env.DIST ?? 'dist'));
const urls = target.paths;
const ctx = await chromium.launchPersistentContext(join(process.env.LOCALAPPDATA ?? '.', 'cakeopedia-smoke-profile'), { channel: 'msedge', headless: false });
const page = ctx.pages()[0] ?? await ctx.newPage();
let rows;
try {
  await page.goto(target.origin + '/', { waitUntil: 'load' });
  for (let i = 0; i < 300 && new URL(page.url()).origin !== target.origin; i++) await page.waitForTimeout(2000);
  if (new URL(page.url()).origin !== target.origin) throw new Error('Access authentication did not return to the requested origin');
  rows = await page.evaluate(async ({ list, origin }) => {
    if (location.origin !== origin) throw new Error('Media probe origin changed');
    const out = [], queue = [...list];
    await Promise.all(Array.from({ length: 8 }, async () => { for (let u; (u = queue.shift()); ) {
      try {
        const r = await fetch(new URL(u, origin), { method: 'HEAD', cache: 'no-store', redirect: 'manual', signal: AbortSignal.timeout(15000) });
        const row = { u, s: r.type === 'opaqueredirect' ? 302 : r.status, t: (r.headers.get('content-type') ?? '').split(';')[0].trim(), l: r.headers.get('content-length'), c: r.headers.get('cache-control') };
        if (row.s === 200 && u.endsWith('.mp4')) {
          try {
            const g = await fetch(new URL(u, origin), { headers: { Range: 'bytes=0-1' }, cache: 'no-store', redirect: 'manual', signal: AbortSignal.timeout(15000) });
            row.rs = g.type === 'opaqueredirect' ? 302 : g.status;
            row.cr = g.headers.get('content-range'); row.rt = (g.headers.get('content-type') ?? '').split(';')[0].trim();
            row.rl = g.headers.get('content-length'); row.rr = g.headers.get('accept-ranges');
            if (row.rs === 206 && row.rl === '2') row.rb = (await g.arrayBuffer()).byteLength;
            else await g.body?.cancel();
          } catch { row.rs = 0; }
        }
        out.push(row);
      } catch { out.push({ u, s: 0 }); }
    } }));
    return out;
  }, { list: urls, origin: target.origin });
} finally { await ctx.close(); }
const bad = browserMediaProblems(rows);
const long = rows.filter((r) => r.s === 200 && /immutable/.test(r.c ?? '')).length;
console.log(`${rows.length} media URLs checked on ${target.origin}; ${rows.length - bad.length} ok; ${long} served with long-lived immutable caching`);
if (bad.length) { console.error('MEDIA PROBLEMS:\n' + bad.slice(0, 20).join('\n') + (bad.length > 20 ? `\n...and ${bad.length - 20} more` : '')); process.exit(1); }
