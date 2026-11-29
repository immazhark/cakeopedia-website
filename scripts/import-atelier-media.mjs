// Copies the Couture Atelier media and fonts from the frozen handover into public/. All images and clips are owner-supplied and the owner
// confirmed (2026-11-29) that every supplied asset is cleared for use. Usage: ATELIER_HANDOVER=<folder> node scripts/import-atelier-media.mjs
import { copyFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';

const root = join(process.env.ATELIER_HANDOVER ?? '../Cakeopedia-Austin-Couture-Atelier-FROZEN-HANDOVER', 'prototype/assets');
const images = ['blush-gold', 'blush-roses', 'wedding', 'red-roses', 'pink-roses', 'fruit', 'minis', 'cut-blush'];
const fonts = ['cormorant-garamond-latin-400-normal', 'cormorant-garamond-latin-500-normal', 'cormorant-garamond-latin-400-italic', 'jost-latin-400-normal', 'jost-latin-500-normal', 'pinyon-script-latin-400-normal'];
mkdirSync('public/atelier/img', { recursive: true });
mkdirSync('public/atelier/video', { recursive: true });
mkdirSync('public/fonts', { recursive: true });
for (const f of fonts) copyFileSync(join(root, 'fonts', `${f}.woff2`), `public/fonts/${f}.woff2`);
for (const v of ['heorshe-loop.mp4', 'heorshe-poster.jpg', 'minis-loop.mp4', 'minis-poster.jpg']) copyFileSync(join(root, 'video', v), `public/atelier/video/${v}`);
for (const n of images) {
  const src = join(root, 'img', `${n}.webp`);
  const meta = await sharp(src).metadata();
  if (meta.exif || meta.icc) throw new Error(`${n} carries metadata; re-encode before publishing`);
  copyFileSync(src, `public/atelier/img/${n}.webp`);
  if (n !== 'cut-blush') await sharp(src).resize({ width: 480 }).webp({ quality: 76 }).toFile(`public/atelier/img/${n}-480.webp`);
  console.log(n, meta.width, 'x', meta.height);
}
