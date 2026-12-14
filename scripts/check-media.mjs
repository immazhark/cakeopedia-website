// Release gate for media in the BUILT site (run after `npm run media && npm run build`; CI has no media, so this
// is not part of `npm run verify`). Fails on: missing or empty files, missing alt, missing width/height, bad
// srcset (descriptor not matching the file, missing sizes, unordered), oversized assets, image metadata
// (EXIF/GPS/XMP/IPTC), videos with audio or location tags, and videos missing poster, muted/playsinline or label.
// F01 fail-closed: the build must hold exactly the approved derivative set derived from src/data/media-manifest.json and
// src/data/gallery-approved.json (no fixed count), each file must decode, and nothing else may ship under /media/.
// `postbuild` runs this with --postbuild so every `npm run build` fails without media; only that mode honours CI's
// SKIP_IMAGE_CHECK=1. check:release runs it without the flag, so the release gate can never be skipped.
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import sharp from 'sharp';
import { htmlFiles, allRefs } from './media-lib.mjs';

if (process.argv.includes('--postbuild') && process.env.SKIP_IMAGE_CHECK === '1') {
  console.log('NOTE postbuild media gate skipped (SKIP_IMAGE_CHECK=1, CI without photos). check:release still enforces it.');
  process.exit(0);
}
const dist = process.env.DIST ?? 'dist';
const KB = 1024, LIMIT = { image: 400 * KB, poster: 120 * KB, video: 1536 * KB };
const errors = [], refs = allRefs(dist);
const bad = (page, msg) => errors.push(`${page}: ${msg}`);
const attr = (tag, n) => { const m = tag.match(new RegExp(String.raw`\s${n}(?:="([^"]*)")?(?=[\s>/])`)); return m ? m[1] ?? '' : undefined; };
const file = (u) => join(dist, u);
const candidates = (set) => set.split(',').map((s) => s.trim().split(/\s+/)).map(([u, d]) => ({ u, w: parseInt(d ?? '', 10), d }));

const widthCache = new Map();
async function dims(u) {
  if (!widthCache.has(u)) widthCache.set(u, existsSync(file(u)) ? (await sharp(file(u), { failOn: 'none' }).metadata()).width : undefined);
  return widthCache.get(u);
}
async function checkSet(page, set, sizes, what) {
  const c = candidates(set);
  if (!c.length || c.some((x) => !/^\/(?:media|atelier|brand)\//.test(x.u ?? '') || !/^[1-9]\d*w$/.test(x.d ?? ''))) return bad(page, `${what}: srcset needs local media, Atelier or brand URLs with positive w descriptors`);
  if (!sizes) bad(page, `${what}: srcset without sizes`);
  if (c.some((x, i) => i && x.w <= c[i - 1].w)) bad(page, `${what}: srcset widths not ascending`);
  for (const x of c) { refs.add(x.u); const w = await dims(x.u); if (w !== undefined && w !== x.w) bad(page, `${x.u}: descriptor ${x.w}w but file is ${w}px wide`); }
}

for (const f of htmlFiles(dist)) {
  const page = f.slice(dist.length + 1), html = readFileSync(f, 'utf8');
  let eager = 0;
  for (const m of html.matchAll(/<picture\b[^>]*>([\s\S]*?)<\/picture>|<img\b[^>]*>/g)) {
    const inner = m[1] ?? '', tag = inner ? inner.match(/<img\b[^>]*>/)?.[0] ?? '' : m[0];
    if (!/\/(?:media|atelier|brand)\//.test(m[0])) continue;
    const legacy = /\/media\//.test(m[0]);
    if (!tag) { bad(page, '<picture> without <img>'); continue; }
    const alt = attr(tag, 'alt');
    if (alt === undefined || (legacy && !alt.trim())) bad(page, `${attr(tag, 'src')}: missing alt (legacy images require nonempty alt)`);
    if (!/^[1-9]\d*$/.test(attr(tag, 'width') ?? '') || !/^[1-9]\d*$/.test(attr(tag, 'height') ?? '')) bad(page, `${attr(tag, 'src')}: needs positive numeric width and height`);
    if (legacy && attr(tag, 'loading') !== 'lazy') eager++;
    const sizes = attr(tag, 'sizes');
    if (attr(tag, 'srcset')) await checkSet(page, attr(tag, 'srcset'), sizes, 'img');
    for (const s of inner.matchAll(/<source\b[^>]*>/g)) {
      const t = attr(s[0], 'type');
      if (!/^image\/(avif|webp)$/.test(t ?? '')) bad(page, `<source> needs type image/avif or image/webp, has ${t}`);
      await checkSet(page, attr(s[0], 'srcset') ?? '', attr(s[0], 'sizes') ?? sizes, `source ${t}`);
    }
    if (legacy && inner && !/image\/avif/.test(inner)) bad(page, `${attr(tag, 'src')}: no AVIF source`);
  }
  if (eager > 4) bad(page, `${eager} images load eagerly (limit 4; only above-the-fold images should)`);
  for (const m of html.matchAll(/<video\b[^>]*>/g)) {
    const v = m[0], poster = attr(v, 'poster');
    if (!poster) bad(page, 'video without poster'); else refs.add(poster);
    if (attr(v, 'autoplay') !== undefined) bad(page, 'video has the autoplay attribute (the hero starts from script, never under reduced motion)');
    if (!['none', 'metadata'].includes(attr(v, 'preload') ?? '')) bad(page, `video preload must be none or metadata, is ${attr(v, 'preload')}`);
    if (attr(v, 'playsinline') === undefined) bad(page, 'video without playsinline');
    if (attr(v, 'controls') === undefined && attr(v, 'muted') === undefined) bad(page, 'video needs controls, or must be muted');
    if (!attr(v, 'aria-label')?.trim()) bad(page, 'video without aria-label');
    if (!attr(v, 'width') || !attr(v, 'height')) bad(page, 'video without width and height');
  }
}

if (!refs.size) errors.push('No media references found in the built pages');
const json = (f) => JSON.parse(readFileSync(f, 'utf8'));
const manifest = json('src/data/media-manifest.json'), gallery = json('src/data/gallery-approved.json');
const approved = new Set([
  ...Object.entries(manifest.images).flatMap(([slug, m]) => m.widths.flatMap((w) => ['avif', 'webp', 'jpg'].map((e) => `/media/img/${slug}-${w}.${e}`))),
  ...Object.keys(manifest.videos).flatMap((slug) => [`/media/video/${slug}.mp4`, `/media/video/${slug}-poster.webp`]),
  ...gallery.flatMap((g) => [480, 800, 1280].flatMap((w) => ['avif', 'webp', 'jpg'].map((e) => `/media/img/${g.slug}-${w}.${e}`))),
]);
for (const r of refs) if (r.startsWith('/media/') && !approved.has(r)) errors.push(`UNAPPROVED: ${r} is referenced but not in the approved manifest`);
const shipped = (d) => existsSync(join(dist, d)) ? readdirSync(join(dist, d)).map((f) => `/${d}/${f}`) : [];
for (const f of [...shipped('media/img'), ...shipped('media/video')]) if (!approved.has(f)) errors.push(`UNAPPROVED: ${f} is in the build but not in the approved manifest`);
for (const a of approved) refs.add(a);
let checked = 0;
for (const r of refs) {
  const p = file(r);
  if (!existsSync(p) || statSync(p).size === 0) { errors.push(`MISSING: ${r}`); continue; }
  checked++;
  const size = statSync(p).size, ext = r.split('.').pop();
  if (ext === 'mp4') {
    if (size > LIMIT.video) errors.push(`OVERSIZED: ${r} is ${Math.round(size / KB)} KB (limit ${LIMIT.video / KB})`);
    let j;
    try { j = JSON.parse(execFileSync(process.env.FFPROBE ?? 'ffprobe', ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', p], { stdio: ['ignore', 'pipe', 'pipe'] }).toString()); }
    catch { errors.push(`CORRUPT: ${r} could not be read as video`); continue; }
    if (!j.streams?.some((s) => s.codec_type === 'video')) { errors.push(`CORRUPT: ${r} has no video stream`); continue; }
    if (j.streams.some((s) => s.codec_type === 'audio')) errors.push(`AUDIO TRACK: ${r}`);
    const tags = Object.keys({ ...j.format.tags, ...j.streams[0]?.tags });
    const meta = tags.filter((k) => /location|gps|xyz|manufacturer|model|author|com\.apple/i.test(k));
    if (meta.length) errors.push(`METADATA: ${r} has ${meta.join(', ')}`);
  } else {
    const lim = /-poster\./.test(r) ? LIMIT.poster : LIMIT.image;
    if (size > lim) errors.push(`OVERSIZED: ${r} is ${Math.round(size / KB)} KB (limit ${lim / KB})`);
    // Full decode, not just the header: a truncated or damaged file fails here.
    try { await sharp(p, { failOn: 'error' }).stats(); } catch { errors.push(`CORRUPT: ${r} does not decode`); continue; }
    const m = await sharp(p, { failOn: 'none' }).metadata();
    const meta = ['exif', 'xmp', 'iptc', 'tifftagPhotoshop'].filter((k) => m[k]);
    if (meta.length) errors.push(`METADATA: ${r} has ${meta.join(', ')}`);
  }
}
console.log(`${refs.size} media files checked, ${approved.size} from the approved manifest (${checked} present, ${errors.length} problems)`);
if (errors.length) { console.error('MEDIA CHECK FAILED:\n' + errors.join('\n')); process.exit(1); }
