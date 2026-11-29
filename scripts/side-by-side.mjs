// Side-by-side review sheet: node scripts/side-by-side.mjs out.png frozen1.png mine1.png [frozen2.png mine2.png ...]  (each pair scaled to the same height)
import sharp from 'sharp';
const [out, ...files] = process.argv.slice(2);
const H = 760, tiles = [];
for (const f of files) { const b = await sharp(f).resize({ height: H, fit: 'inside' }).png().toBuffer(); tiles.push({ b, w: (await sharp(b).metadata()).width }); }
const gap = 12, W = tiles.reduce((a, t) => a + t.w + gap, 0);
let x = 0; const comp = tiles.map((t) => { const c = { input: t.b, left: x, top: 0 }; x += t.w + gap; return c; });
await sharp({ create: { width: W, height: H, channels: 3, background: '#888' } }).composite(comp).png().toFile(out);
