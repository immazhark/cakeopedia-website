// Build-time pull of the owner's published gallery photographs into src/data/gallery-approved.json and public/media/img.
// No GALLERY_URL: do nothing (the committed file, empty by default, is used). Any failure fails the build, so a broken pull can never
// silently drop photographs from, or add an unchecked one to, the public site; the last good deployment stays live.
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const base = process.env.GALLERY_URL; // https origin of the site's Worker, for example https://example.workers.dev
if (!base) process.exit(0);
if (!base.startsWith('https://')) throw new Error('GALLERY_URL must be https');
const CATS = ['floral', 'custom-theme', 'vintage'], WIDTHS = [480, 800, 1280], MAX = 5 * 1024 * 1024;
const get = async (path) => {
  const res = await fetch(new URL(path, base), { signal: AbortSignal.timeout(30_000), redirect: 'error' });
  if (!res.ok) throw new Error(`gallery pull failed: ${path} HTTP ${res.status}`);
  return res;
};
const { items } = await (await get('/api/gallery')).json();
if (!Array.isArray(items) || items.length > 500) throw new Error('gallery pull: bad list');
const ENC = { avif: (s) => s.avif({ quality: 52, effort: 5 }), webp: (s) => s.webp({ quality: 74 }), jpg: (s) => s.jpeg({ quality: 74, mozjpeg: true }) };
await mkdir(new URL('../public/media/img/', import.meta.url), { recursive: true });
const out = [];
for (const it of items) {
  if (!/^g-[0-9a-f]{8}$/.test(it.id) || !CATS.includes(it.category) || typeof it.alt !== 'string' || it.alt.trim().length < 5) throw new Error(`gallery pull: invalid item ${it.id}`);
  const buf = Buffer.from(await (await get(`/api/gallery/${it.id}/image`)).arrayBuffer());
  if (buf.length > MAX) throw new Error(`gallery pull: ${it.id} too large`);
  const src = sharp(buf, { failOn: 'error' }).rotate(); // EXIF orientation applied; sharp writes no metadata
  const flat = await src.clone().toBuffer(), meta = await sharp(flat).metadata();
  for (const w of WIDTHS) for (const [ext, enc] of Object.entries(ENC)) await enc(sharp(flat).resize({ width: w, withoutEnlargement: true })).toFile(fileURLToPath(new URL(`../public/media/img/${it.id}-${w}.${ext}`, import.meta.url)));
  const s = await sharp(flat).resize(32, 32, { fit: 'inside' }).stats(), c = s.channels;
  const bg = '#' + [0, 1, 2].map((i) => Math.round(c[Math.min(i, c.length - 1)].mean).toString(16).padStart(2, '0')).join('');
  out.push({ slug: it.id, cat: it.category, alt: it.alt.trim(), w: meta.width, h: meta.height, bg });
}
const target = new URL('../src/data/gallery-approved.json', import.meta.url);
const next = JSON.stringify(out, null, 2) + '\n', prev = await readFile(target, 'utf8').catch(() => '');
if (prev !== next) { await writeFile(new URL('gallery-approved.json.tmp', target), next); await rename(new URL('gallery-approved.json.tmp', target), target); }
console.log(`gallery: ${out.length} photograph(s) ${prev === next ? 'unchanged' : 'written'}`);
